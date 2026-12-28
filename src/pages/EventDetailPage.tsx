import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react';
import { fetchEvent } from '../lib/api';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Event, Gallery } from '../lib/types';
import { GalleryCards } from './GalleriesPage';
import { ErrorState, LoadingState } from './LoadingState';

export function EventDetailPage({ id, galleries }: { id: string; galleries: Gallery[] }) {
  const { t, pick, lang } = useLang();
  const [event, setEvent] = useState<Event | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchEvent(id)
      .then((row) => {
        if (active) setEvent(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <ErrorState message={t('events.notFound')} />;
  if (!event) return <LoadingState label={t('loading.default')} />;

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('events')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('events.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
            <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-semibold text-primary-700">
              {t((`events.category.${event.category}`) as never)}
            </span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(event.titleEn, event.titleDv)}</h1>
          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl bg-sand-100 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('events.time')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                <CalendarDays size={15} />
                {formatDate(event.eventDate, lang)}
                {event.startTime ? ` · ${event.startTime}` : ''}
                {event.endTime ? ` – ${event.endTime}` : ''}
              </dd>
            </div>
            {event.location && (
              <div className="rounded-2xl bg-sand-100 p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('events.location')}</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                  <MapPin size={15} />
                  {event.location}
                </dd>
              </div>
            )}
          </dl>
        </header>

        {(event.descriptionEn || event.descriptionDv) && (
          <pre className="mt-6 whitespace-pre-wrap font-body text-[15px] leading-relaxed text-ink-700">
            {pick(event.descriptionEn, event.descriptionDv)}
          </pre>
        )}
      </article>

      {galleries.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-bold text-ink-900">{t('galleries.related')}</h2>
          <GalleryCards galleries={galleries} />
        </section>
      )}
    </div>
  );
}
