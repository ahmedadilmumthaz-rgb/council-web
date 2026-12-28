export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type Body = Record<string, unknown>;

export function asObject(value: unknown): Body {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'Expected a JSON object in the request body.');
  }
  return value as Body;
}

interface TextOptions {
  label: string;
  max?: number;
  required?: boolean;
}

export function text(body: Body, key: string, options: TextOptions): string {
  const { label, max = 40_000, required = true } = options;
  const raw = body[key];

  if (raw === undefined || raw === null) {
    if (required) throw new ApiError(400, `${label} is required.`);
    return '';
  }

  if (typeof raw !== 'string') {
    throw new ApiError(400, `${label} must be text.`);
  }

  const value = raw.trim();
  if (required && value.length === 0) {
    throw new ApiError(400, `${label} is required.`);
  }
  if (value.length > max) {
    throw new ApiError(400, `${label} must be ${max} characters or fewer.`);
  }
  return value;
}

export function oneOf<T extends string>(
  body: Body,
  key: string,
  values: readonly T[],
  label: string
): T {
  const raw = body[key];
  if (typeof raw !== 'string' || !values.includes(raw as T)) {
    throw new ApiError(400, `${label} is not valid.`);
  }
  return raw as T;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function dateOnly(
  body: Body,
  key: string,
  label: string,
  options: { required?: boolean } = {}
): Date | null {
  const raw = body[key];

  if (raw === undefined || raw === null || raw === '') {
    if (options.required) throw new ApiError(400, `${label} is required.`);
    return null;
  }

  if (typeof raw !== 'string' || !DATE_PATTERN.test(raw)) {
    throw new ApiError(400, `${label} must be a date in YYYY-MM-DD format.`);
  }

  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `${label} is not a real date.`);
  }
  return parsed;
}

export function integer(
  body: Body,
  key: string,
  label: string,
  options: { min: number; max: number; fallback: number }
): number {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === '') return options.fallback;

  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(value) || value < options.min || value > options.max) {
    throw new ApiError(400, `${label} must be a whole number between ${options.min} and ${options.max}.`);
  }
  return value;
}

export function optionalNumber(
  body: Body,
  key: string,
  label: string,
  options: { min: number; max: number }
): number | null {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === '') return null;
  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(value) || value < options.min || value > options.max) {
    throw new ApiError(400, `${label} must be a number between ${options.min} and ${options.max}.`);
  }
  return Math.round(value * 1000) / 1000;
}

export function amount(body: Body, key: string, label: string): number {
  const raw = body[key];
  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 9_999_999_999.99) {
    throw new ApiError(400, `${label} must be a positive number.`);
  }
  return Math.round(value * 100) / 100;
}

export function tagList(body: Body, key: string, label: string): string[] {
  const raw = body[key];
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new ApiError(400, `${label} must be a list of tags.`);
  }
  if (raw.length > 20) {
    throw new ApiError(400, `${label} can have at most 20 tags.`);
  }

  const tags = raw.map((tag) => {
    if (typeof tag !== 'string') {
      throw new ApiError(400, `${label} must only contain text.`);
    }
    return tag.trim().slice(0, 60);
  });

  return tags.filter((tag) => tag.length > 0);
}
