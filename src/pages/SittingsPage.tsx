import { useMemo, useState } from 'react';
import { CalendarDays, MapPin, ChevronRight } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { Sitting, SittingBody } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function SittingsPage({ sittings }: { sittings: Sitting[] }) {
  const { t, pick, lang } = useLang();
  const [body, setBody] = useState<'all' | SittingBody>('all');

  const filtered = useMemo(() => sittings.filter((s) => body === 'all' || s.body === body), [sittings, body]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="sittings" title={t('sittings.title')} subtitle={t('sittings.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', 'council', 'wdc'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setBody(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                body === value ? 'bg-white text-primary-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {value === 'all' ? t('pubs.tab.all') : t((`sittings.tab.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {filtered.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('sittings.empty')} />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {filtered.map((sitting) => (
            <button
              key={sitting.id}
              onClick={() => navigate(`sitting-${sitting.id}`)}
              className="group flex w-full flex-wrap items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                <CalendarDays size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="text-ink-600">{sitting.reference}</span>
                  <span>·</span>
                  <span>{t((`gov.body.${sitting.body}`) as never)}</span>
                  <span>·</span>
                  <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">
                    {t((`gov.sittingStatus.${sitting.status}`) as never)}
                  </span>
                </span>
                <span className="mt-1.5 block font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(sitting.titleEn, sitting.titleDv)}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                  <span className="flex items-center gap-1">
                    <CalendarDays size={13} />
                    {formatDate(sitting.date, lang)}
                  </span>
                  {sitting.venue && (
                    <span className="flex items-center gap-1">
                      <MapPin size={13} />
                      {sitting.venue}
                    </span>
                  )}
                </span>
              </span>
              <ChevronRight
                size={18}
                className="text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-700 rtl:rotate-180"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
