import { ChevronRight, Scale } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { Resolution } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function ResolutionsPage({ resolutions }: { resolutions: Resolution[] }) {
  const { t, pick, lang } = useLang();

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="resolutions" title={t('resolutions.title')} subtitle={t('resolutions.subtitle')} />

      {resolutions.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('resolutions.empty')} />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {resolutions.map((resolution) => (
            <button
              key={resolution.id}
              onClick={() => navigate(`resolution-${resolution.id}`)}
              className="group flex w-full flex-wrap items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-accent-700">
                <Scale size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="text-ink-600">{resolution.reference}</span>
                  <span>·</span>
                  <span className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold text-accent-700">
                    {t((`gov.resolutionStatus.${resolution.status}`) as never)}
                  </span>
                </span>
                <span className="mt-1.5 block font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-accent-700">
                  {pick(resolution.titleEn, resolution.titleDv)}
                </span>
                <span className="mt-2 block text-xs text-ink-500">{formatDate(resolution.decisionDate, lang)}</span>
              </span>
              <ChevronRight
                size={18}
                className="text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-700 rtl:rotate-180"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
