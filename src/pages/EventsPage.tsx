import { useMemo, useState } from 'react';
import { CalendarDays, MapPin, ChevronRight } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { Event, EventCategory } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function EventsPage({ events }: { events: Event[] }) {
  const { t, pick, lang } = useLang();
  const [category, setCategory] = useState<'all' | EventCategory>('all');

  const filtered = useMemo(() => events.filter((e) => category === 'all' || e.category === category), [events, category]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="events" title={t('events.title')} subtitle={t('events.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', 'community', 'cultural', 'sports', 'official', 'workshop', 'other'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                category === value ? 'bg-white text-primary-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {value === 'all' ? t('events.category.all') : t((`events.category.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {filtered.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('events.empty')} />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {filtered.map((event) => (
            <button
              key={event.id}
              onClick={() => navigate(`event-${event.id}`)}
              className="group flex w-full flex-wrap items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                <CalendarDays size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="text-ink-600">{t((`events.category.${event.category}`) as never)}</span>
                  <span>·</span>
                  <span>{formatDate(event.eventDate, lang)}</span>
                </span>
                <span className="mt-1.5 block font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(event.titleEn, event.titleDv)}
                </span>
                {event.location && (
                  <span className="mt-2 flex items-center gap-1 text-xs text-ink-500">
                    <MapPin size={13} />
                    {event.location}
                  </span>
                )}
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
