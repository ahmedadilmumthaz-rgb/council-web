import { randomUUID } from 'node:crypto';
import { ApiError, type Body } from './validation';

export const FORM_FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'date', 'select', 'checkbox'] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FormFieldDef {
  id: string;
  type: FormFieldType;
  labelEn: string;
  labelDv: string;
  placeholderEn: string;
  placeholderDv: string;
  required: boolean;
  optionsEn: string[];
  optionsDv: string[];
}

export const FORM_STATUSES = ['draft', 'open', 'closed'] as const;
export type FormStatusValue = (typeof FORM_STATUSES)[number];

const MAX_FIELDS = 40;
const MAX_OPTIONS = 30;
const MAX_LABEL = 160;
const MAX_OPTION = 120;
const MAX_ANSWER = 4000;

function asTrimmedString(value: unknown, label: string, max: number, required: boolean): string {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, `${label} is required.`);
    return '';
  }
  if (typeof value !== 'string') throw new ApiError(400, `${label} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new ApiError(400, `${label} is required.`);
  if (trimmed.length > max) throw new ApiError(400, `${label} must be ${max} characters or fewer.`);
  return trimmed;
}

function asBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  return fallback;
}

function parseOptions(value: unknown, label: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new ApiError(400, `${label} must be a list.`);
  if (value.length > MAX_OPTIONS) throw new ApiError(400, `${label} may have at most ${MAX_OPTIONS} options.`);
  const out = value.map((item, index) => asTrimmedString(item, `${label} ${index + 1}`, MAX_OPTION, true));
  return out;
}

export function parseFormFields(raw: unknown): FormFieldDef[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new ApiError(400, 'Form fields must be a list.');
  if (raw.length > MAX_FIELDS) throw new ApiError(400, `A form may have at most ${MAX_FIELDS} fields.`);

  const seen = new Set<string>();
  return raw.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ApiError(400, `Field ${index + 1} is invalid.`);
    }
    const field = item as Body;
    const typeRaw = asTrimmedString(field.type, `Field ${index + 1} type`, 30, true);
    if (!(FORM_FIELD_TYPES as readonly string[]).includes(typeRaw)) {
      throw new ApiError(400, `Field ${index + 1} has an unsupported type.`);
    }
    const type = typeRaw as FormFieldType;
    const idRaw = typeof field.id === 'string' && field.id.trim() ? field.id.trim() : randomUUID();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(idRaw)) {
      throw new ApiError(400, `Field ${index + 1} has an invalid id.`);
    }
    if (seen.has(idRaw)) throw new ApiError(400, `Field "${idRaw}" is duplicated.`);
    seen.add(idRaw);

    const labelEn = asTrimmedString(field.labelEn, `Field ${index + 1} English label`, MAX_LABEL, true);
    const labelDv = asTrimmedString(field.labelDv, `Field ${index + 1} Dhivehi label`, MAX_LABEL, true);
    const placeholderEn = asTrimmedString(field.placeholderEn, `Field ${index + 1} English placeholder`, MAX_LABEL, false);
    const placeholderDv = asTrimmedString(field.placeholderDv, `Field ${index + 1} Dhivehi placeholder`, MAX_LABEL, false);
    const required = asBool(field.required, false);

    let optionsEn = parseOptions(field.optionsEn, `Field ${index + 1} English options`);
    let optionsDv = parseOptions(field.optionsDv, `Field ${index + 1} Dhivehi options`);
    if (type === 'select') {
      if (optionsEn.length < 1) throw new ApiError(400, `Select field "${labelEn}" needs at least one option.`);
      if (optionsDv.length !== optionsEn.length) {
        throw new ApiError(400, `Select field "${labelEn}" must have the same number of English and Dhivehi options.`);
      }
    } else {
      optionsEn = [];
      optionsDv = [];
    }

    return { id: idRaw, type, labelEn, labelDv, placeholderEn, placeholderDv, required, optionsEn, optionsDv };
  });
}

export function parseDeadline(raw: unknown): Date | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string') throw new ApiError(400, 'Deadline must be a date/time value.');
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Deadline is not a valid date/time.');
  return date;
}

export function isFormOpen(status: string, deadline: Date | null): boolean {
  if (status !== 'open') return false;
  if (deadline && deadline.getTime() < Date.now()) return false;
  return true;
}

export function validateSubmissionAnswers(fields: FormFieldDef[], raw: unknown): Record<string, string | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(400, 'Submission answers must be an object.');
  }
  const source = raw as Body;
  const out: Record<string, string | boolean> = {};

  for (const field of fields) {
    const value = source[field.id];

    if (field.type === 'checkbox') {
      const checked = value === true || value === 'true' || value === '1' || value === 'on';
      if (field.required && !checked) {
        throw new ApiError(400, `"${field.labelEn}" is required.`);
      }
      out[field.id] = checked;
      continue;
    }

    const textValue = value === undefined || value === null ? '' : String(value).trim();
    if (!textValue) {
      if (field.required) throw new ApiError(400, `"${field.labelEn}" is required.`);
      out[field.id] = '';
      continue;
    }
    if (textValue.length > MAX_ANSWER) {
      throw new ApiError(400, `"${field.labelEn}" is too long.`);
    }

    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(textValue)) {
      throw new ApiError(400, `"${field.labelEn}" must be a valid email address.`);
    }
    if (field.type === 'number' && !Number.isFinite(Number(textValue))) {
      throw new ApiError(400, `"${field.labelEn}" must be a number.`);
    }
    if (field.type === 'date') {
      const d = new Date(textValue);
      if (Number.isNaN(d.getTime())) throw new ApiError(400, `"${field.labelEn}" must be a valid date.`);
    }
    if (field.type === 'select' && !field.optionsEn.includes(textValue)) {
      throw new ApiError(400, `"${field.labelEn}" contains an invalid option.`);
    }
    if (field.type === 'phone' && textValue.length < 5) {
      throw new ApiError(400, `"${field.labelEn}" must be a valid phone number.`);
    }

    out[field.id] = textValue;
  }

  return out;
}
