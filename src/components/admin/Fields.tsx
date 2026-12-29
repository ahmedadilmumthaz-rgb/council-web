import { useState, type ReactNode } from 'react';
import { Languages, Loader2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { TranslationLanguage } from '../../lib/types';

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

/**
 * A text input/textarea with a hover translate icon. The icon sits at the end
 * of the field: right side of English (LTR) fields, left side of Dhivehi (RTL)
 * fields. Clicking it translates this field's text into the other language and
 * hands the result to `onTranslated` (the paired field's setter).
 */
export function TranslatableInput({
  value,
  onChange,
  onTranslated,
  language,
  multiline = false,
  rows = 4,
  required = false,
  placeholder,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  onTranslated: (value: string) => void;
  language: TranslationLanguage;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dir = language === 'en' ? 'ltr' : 'rtl';
  const targetLabel = language === 'en' ? 'Dhivehi' : 'English';

  const translate = async () => {
    const text = value.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await adminApi.translation.translate({
        text,
        from: language,
        to: language === 'en' ? 'dv' : 'en',
      });
      if (!result.text.trim()) throw new Error('The translation was empty.');
      onTranslated(result.text);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const controlClass = `${inputClass} !pe-10 ${className}`.trim();
  const buttonClass = `absolute end-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/95 text-ink-400 shadow-sm ring-1 ring-ink-100 transition-all hover:bg-primary-50 hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-40 ${
    multiline ? 'top-2' : 'top-1/2 -translate-y-1/2'
  } ${busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 max-sm:opacity-70'}`;

  return (
    <span className="block">
      <span className="group relative block" dir={dir}>
        {multiline ? (
          <textarea
            dir={dir}
            rows={rows}
            required={required}
            value={value}
            placeholder={placeholder}
            aria-label={ariaLabel}
            onChange={(e) => onChange(e.target.value)}
            className={controlClass}
          />
        ) : (
          <input
            dir={dir}
            required={required}
            value={value}
            placeholder={placeholder}
            aria-label={ariaLabel}
            onChange={(e) => onChange(e.target.value)}
            className={controlClass}
          />
        )}
        <button
          type="button"
          onClick={translate}
          disabled={busy || !value.trim()}
          title={`Translate to ${targetLabel}`}
          aria-label={`Translate to ${targetLabel}`}
          className={buttonClass}
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Languages size={15} />}
        </button>
      </span>
      {error && (
        <span role="alert" className="mt-1 block text-[11px] text-danger-600">
          {error}
        </span>
      )}
    </span>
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
          <TranslatableInput
            language="en"
            value={en}
            onChange={onEnChange}
            onTranslated={onDvChange}
            multiline={multiline}
            rows={rows}
            required={required}
            placeholder={placeholderEn}
          />
        </Field>
        <Field label={`${label} · ${t('admin.lang.dv')}`}>
          <TranslatableInput
            language="dv"
            value={dv}
            onChange={onDvChange}
            onTranslated={onEnChange}
            multiline={multiline}
            rows={rows}
            required={required}
            placeholder={placeholderDv}
          />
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
