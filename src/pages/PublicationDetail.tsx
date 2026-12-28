import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { formatDate, PUB_STATUS_STYLE } from '../lib/format';
import { fetchPublicationForms, submitForm, errorMessage } from '../lib/api';
import type { FormAnswers, PublicRegistrationForm, Publication } from '../lib/types';
import { useLang } from '../lib/i18n';
import { Field, inputClass } from '../components/admin/Fields';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PublicationDetail({
  pub,
  onComment,
}: {
  pub: Publication;
  onComment: () => void;
}) {
  const { t, pick, lang } = useLang();
  const tags = lang === 'dv' && pub.tagsDv.length > 0 ? pub.tagsDv : pub.tagsEn;
  const [forms, setForms] = useState<PublicRegistrationForm[]>([]);

  useEffect(() => {
    let active = true;
    fetchPublicationForms(pub.id)
      .then((rows) => {
        if (active) setForms(rows);
      })
      .catch(() => {
        if (active) setForms([]);
      });
    return () => {
      active = false;
    };
  }, [pub.id]);

  return (
    <article>
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
        <span className="rounded-lg bg-ink-50 px-2 py-0.5 text-ink-600">{pub.docNumber}</span>
        <span>{t((`category.${pub.category}`) as never)}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal ${PUB_STATUS_STYLE[pub.status]}`}>
          {t((`pubStatus.${pub.status}`) as never)}
        </span>
      </div>

      <h3 className="mt-4 font-title text-2xl font-bold leading-snug text-ink-900 sm:text-3xl">
        {pick(pub.titleEn, pub.titleDv)}
      </h3>

      <dl className="mt-6 grid grid-cols-2 gap-4">
        {[
          { label: t('detail.published'), value: formatDate(pub.publishedDate, lang) },
          { label: t('detail.effective'), value: formatDate(pub.effectiveDate, lang) },
        ].map((d) => (
          <div key={d.label} className="rounded-2xl bg-sand-100 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{d.label}</dt>
            <dd className="mt-1 font-display font-semibold text-ink-900">{d.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 rounded-2xl bg-primary-50 p-5 font-subtitle text-sm leading-relaxed text-primary-900">
        {pick(pub.summaryEn, pub.summaryDv)}
      </p>

      <div className="mt-6 rounded-2xl border border-ink-100 bg-white p-6 shadow-card">
        <pre className="whitespace-pre-wrap font-body text-[15px] leading-relaxed text-ink-700">
          {pick(pub.bodyEn, pub.bodyDv)}
        </pre>
      </div>

      {pub.attachments && pub.attachments.length > 0 && (
        <section className="mt-6">
          <h4 className="font-display text-sm font-bold text-ink-900">{t('detail.attachments')}</h4>
          <div className="mt-3 space-y-2">
            {pub.attachments.map((att) => (
              <a
                key={att.id}
                href={att.url}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="flex items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-4 py-3 shadow-sm transition-colors hover:border-primary-200 hover:bg-primary-50/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                    <FileText size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900" dir="ltr">{att.name}</p>
                    <p className="text-[11px] text-ink-400" dir="ltr">{formatBytes(att.size)}</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary-700">
                  <Download size={14} />
                  {t('detail.download')}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span key={tag} className="rounded-full bg-ink-50 px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-ink-100">
            {tag}
          </span>
        ))}
      </div>

      {forms.length > 0 && (
        <section className="mt-8 space-y-4">
          <h4 className="font-display text-lg font-bold text-ink-900">{t('forms.sectionTitle')}</h4>
          {forms.map((form) => (
            <PublicFormCard key={form.id} form={form} />
          ))}
        </section>
      )}

      {pub.status === 'open_consultation' && (
        <button onClick={onComment} className="mt-8 w-full rounded-full bg-primary-700 px-5 py-3.5 text-sm font-semibold text-white shadow-card transition-all hover:bg-primary-800 hover:shadow-card-hover">
          {t('detail.comment')}
        </button>
      )}
    </article>
  );
}

function PublicFormCard({ form }: { form: PublicRegistrationForm }) {
  const { t, pick, lang } = useLang();
  const [answers, setAnswers] = useState<FormAnswers>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAnswer = (id: string, value: string | boolean) => setAnswers((a) => ({ ...a, [id]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submitForm(form.id, answers);
      setDone(true);
      setAnswers({});
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex rounded-full bg-success-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-success-700">{t('forms.open')}</p>
          <h5 className="mt-2 font-display text-base font-bold text-ink-900">{pick(form.titleEn, form.titleDv)}</h5>
          {(form.descriptionEn || form.descriptionDv) && <p className="mt-1 text-sm leading-relaxed text-ink-600">{pick(form.descriptionEn, form.descriptionDv)}</p>}
        </div>
        {form.deadline && (
          <p className="text-xs text-ink-500">
            <span className="font-semibold">{t('forms.deadline')}:</span> {new Date(form.deadline).toLocaleString()}
          </p>
        )}
      </div>

      {done ? (
        <p className="mt-4 rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">{t('forms.success')}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          {form.fields.map((field) => {
            const label = pick(field.labelEn, field.labelDv) || field.labelEn;
            const placeholder = pick(field.placeholderEn, field.placeholderDv);
            const value = answers[field.id];

            if (field.type === 'checkbox') {
              return (
                <label key={field.id} className="flex items-start gap-2 text-sm text-ink-800">
                  <input
                    type="checkbox"
                    checked={value === true}
                    onChange={(e) => setAnswer(field.id, e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-ink-300 text-primary-700"
                    required={field.required}
                  />
                  <span>
                    {label}
                    {field.required && <span className="text-danger-600"> *</span>}
                  </span>
                </label>
              );
            }

            if (field.type === 'textarea') {
              return (
                <Field key={field.id} label={label + (field.required ? ' *' : '')}>
                  <textarea
                    dir={lang === 'dv' ? 'rtl' : 'ltr'}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(field.id, e.target.value)}
                    placeholder={placeholder}
                    required={field.required}
                    rows={4}
                    className={inputClass}
                  />
                </Field>
              );
            }

            if (field.type === 'select') {
              const options = lang === 'dv' && field.optionsDv.length === field.optionsEn.length ? field.optionsDv : field.optionsEn;
              const values = field.optionsEn;
              return (
                <Field key={field.id} label={label + (field.required ? ' *' : '')}>
                  <select
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(field.id, e.target.value)}
                    required={field.required}
                    className={`${inputClass} appearance-none`}
                  >
                    <option value="">{t('forms.select')}</option>
                    {options.map((opt, i) => (
                      <option key={values[i] ?? opt} value={values[i] ?? opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </Field>
              );
            }

            const inputType = field.type === 'phone' ? 'tel' : field.type;
            const dir =
              field.type === 'email' || field.type === 'phone' || field.type === 'number' || field.type === 'date'
                ? 'ltr'
                : lang === 'dv'
                  ? 'rtl'
                  : 'ltr';
            return (
              <Field key={field.id} label={label + (field.required ? ' *' : '')}>
                <input
                  type={inputType}
                  dir={dir}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(e) => setAnswer(field.id, e.target.value)}
                  placeholder={placeholder}
                  required={field.required}
                  className={inputClass}
                />
              </Field>
            );
          })}

          {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
          >
            {busy ? t('forms.submitting') : t('forms.submit')}
          </button>
        </form>
      )}
    </div>
  );
}
