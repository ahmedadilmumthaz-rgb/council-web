import type { ReactNode } from 'react';
import { useLang } from '../../lib/i18n';

export const inputClass =
  'w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 shadow-sm transition-colors placeholder:text-ink-400 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:bg-ink-50';

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}

export function BilingualField({
  label,
  en,
  dv,
  onEnChange,
  onDvChange,
  multiline = false,
  rows = 4,
  hint,
  required = true,
  placeholderEn,
  placeholderDv,
}: {
  label: string;
  en: string;
  dv: string;
  onEnChange: (value: string) => void;
  onDvChange: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
  required?: boolean;
  placeholderEn?: string;
  placeholderDv?: string;
}) {
  const { t } = useLang();

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`${label} · ${t('admin.lang.en')}`}>
          {multiline ? (
            <textarea
              dir="ltr"
              rows={rows}
              required={required}
              value={en}
              placeholder={placeholderEn}
              onChange={(e) => onEnChange(e.target.value)}
              className={inputClass}
            />
          ) : (
            <input
              dir="ltr"
              required={required}
              value={en}
              placeholder={placeholderEn}
              onChange={(e) => onEnChange(e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={`${label} · ${t('admin.lang.dv')}`}>
          {multiline ? (
            <textarea
              dir="rtl"
              rows={rows}
              required={required}
              value={dv}
              placeholder={placeholderDv}
              onChange={(e) => onDvChange(e.target.value)}
              className={`${inputClass} font-[inherit]`}
            />
          ) : (
            <input
              dir="rtl"
              required={required}
              value={dv}
              placeholder={placeholderDv}
              onChange={(e) => onDvChange(e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
      </div>
      {hint && <p className="mt-1 text-[11px] text-ink-400">{hint}</p>}
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} appearance-none`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
