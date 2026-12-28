import { useEffect, useState } from 'react';
import { ExternalLink, RotateCcw, Save } from 'lucide-react';
import { BilingualField } from '../../components/admin/Fields';
import { adminApi, errorMessage, fetchPages } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { PAGE_SECTIONS } from '../../lib/pageFields';
import { navigate } from '../../lib/router';
import { STRINGS, type StringKey } from '../../lib/strings';
import type { PageContent, PageName, SitePages } from '../../lib/types';

export function PagePanel({
  page,
  onSaved,
}: {
  page: PageName;
  onSaved: (pages: SitePages) => void;
}) {
  const { t } = useLang();
  const sections = PAGE_SECTIONS[page];
  const [values, setValues] = useState<PageContent>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [baseline, setBaseline] = useState('{}');
  const [hasStored, setHasStored] = useState(false);

  useEffect(() => {
    let active = true;
    setReady(false);
    setError(null);
    fetchPages()
      .then((pages) => {
        if (!active) return;
        const allowed = new Set(sections.flatMap((section) => section.fields.map((f) => f.key)));
        const clean = Object.fromEntries(
          Object.entries(pages[page]).filter(([key]) => allowed.has(key))
        );
        setValues(clean);
        setBaseline(JSON.stringify(clean));
        setHasStored(Object.keys(clean).length > 0);
        setReady(true);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [page, sections, attempt]);

  const dirty = ready && JSON.stringify(values) !== baseline;

  const change = (key: string, side: 'en' | 'dv', next: string) => {
    setNotice(null);
    setValues((current) => {
      const entry = current[key] ?? { en: '', dv: '' };
      return { ...current, [key]: { ...entry, [side]: next } };
    });
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pages = await adminApi.pages.save(page, values);
      setValues(pages[page]);
      setBaseline(JSON.stringify(pages[page]));
      setHasStored(Object.keys(pages[page]).length > 0);
      onSaved(pages);
      setNotice(t('admin.page.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!window.confirm(t('admin.page.resetConfirm'))) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pages = await adminApi.pages.reset(page);
      setValues(pages[page]);
      setBaseline(JSON.stringify(pages[page]));
      setHasStored(false);
      onSaved(pages);
      setNotice(t('admin.page.resetDone'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">
            {t(page === 'home' ? 'admin.page.home.title' : 'admin.page.about.title')}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">
            {t(page === 'home' ? 'admin.page.home.subtitle' : 'admin.page.about.subtitle')}
          </p>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-ink-400">
            {t('admin.page.note')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(page)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-card ring-1 ring-ink-100 transition-colors hover:bg-primary-50"
        >
          {t('admin.page.view')}
          <ExternalLink size={14} />
        </button>
      </div>

      {sections.map((section) => (
        <div
          key={section.id}
          className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6"
        >
          <h3 className="font-display text-base font-bold text-ink-900">{t(section.titleKey)}</h3>
          <div className="mt-4 space-y-4">
            {section.fields.map((field) => (
              <BilingualField
                key={field.key}
                label={t(field.labelKey, field.labelVars)}
                en={values[field.key]?.en ?? ''}
                dv={values[field.key]?.dv ?? ''}
                onEnChange={(next) => change(field.key, 'en', next)}
                onDvChange={(next) => change(field.key, 'dv', next)}
                multiline={field.multiline}
                rows={field.rows}
                required={false}
                placeholderEn={STRINGS[field.key as StringKey]?.en}
                placeholderDv={STRINGS[field.key as StringKey]?.dv}
              />
            ))}
          </div>
        </div>
      ))}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          <span>{error}</span>
          {!ready && (
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-danger-700 ring-1 ring-danger-200"
            >
              {t('admin.retry')}
            </button>
          )}
        </div>
      )}
      {notice && !error && (
        <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!ready || busy || !dirty}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
        >
          <Save size={15} />
          {busy ? t('admin.page.saving') : t('admin.page.save')}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={!ready || busy || !hasStored}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
        >
          <RotateCcw size={15} />
          {t('admin.page.reset')}
        </button>
        {dirty && (
          <span className="text-xs font-medium text-warning-700">{t('admin.page.unsaved')}</span>
        )}
      </div>
    </section>
  );
}
