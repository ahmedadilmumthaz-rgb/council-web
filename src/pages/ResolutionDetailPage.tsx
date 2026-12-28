import { useEffect, useState } from 'react';
import { ArrowLeft, Scale, User } from 'lucide-react';
import { fetchResolution } from '../lib/api';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Resolution } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

export function ResolutionDetailPage({ id }: { id: string }) {
  const { t, pick, lang } = useLang();
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchResolution(id)
      .then((row) => {
        if (active) setResolution(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <ErrorState message={t('resolution.notFound')} />;
  if (!resolution) return <LoadingState label={t('loading.default')} />;

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('resolutions')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-accent-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('resolution.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
            <span className="rounded-lg bg-ink-50 px-2 py-0.5 text-ink-600">{resolution.reference}</span>
            <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-[10px] font-semibold text-accent-700">
              {t((`gov.resolutionStatus.${resolution.status}`) as never)}
            </span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(resolution.titleEn, resolution.titleDv)}</h1>
          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-sand-100 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('resolution.decisionDate')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                <Scale size={15} />
                {formatDate(resolution.decisionDate, lang)}
              </dd>
            </div>
            {(resolution.responsibleEn || resolution.responsibleDv) && (
              <div className="rounded-2xl bg-sand-100 p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('resolution.responsible')}</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                  <User size={15} />
                  {pick(resolution.responsibleEn, resolution.responsibleDv)}
                </dd>
              </div>
            )}
          </dl>
        </header>

        {(resolution.descriptionEn || resolution.descriptionDv) && (
          <pre className="mt-6 whitespace-pre-wrap rounded-2xl border border-ink-100 bg-white p-5 font-body text-[15px] leading-relaxed text-ink-700">
            {pick(resolution.descriptionEn, resolution.descriptionDv)}
          </pre>
        )}

        {resolution.updates.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-900">{t('resolution.updates')}</h2>
            <ol className="mt-4 space-y-3 border-s border-ink-200 ps-4">
              {resolution.updates.map((u) => (
                <li key={u.id}>
                  <p className="text-sm text-ink-700">{pick(u.noteEn, u.noteDv)}</p>
                  <p className="text-xs text-ink-400">{formatDate(u.date, lang)}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}
