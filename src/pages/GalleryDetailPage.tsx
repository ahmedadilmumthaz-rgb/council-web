import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Gallery } from '../lib/types';
import { ErrorState } from './LoadingState';

export function GalleryDetailPage({ gallery }: { gallery: Gallery | undefined }) {
  const { t, pick, lang } = useLang();
  const [open, setOpen] = useState<number | null>(null);
  const count = gallery?.items.length ?? 0;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((open + 1) % count);
      if (e.key === 'ArrowLeft') setOpen((open - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, count]);

  if (!gallery) return <ErrorState message={t('galleries.notFound')} />;

  const current = open === null ? null : gallery.items[open];
  const controlClass = 'rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/25';

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('galleries')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('galleries.back')}
      </button>

      <header>
        <h1 className="font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(gallery.titleEn, gallery.titleDv)}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-500">
          <span>{formatDate(gallery.date, lang)}</span>
          {gallery.eventId && (
            <button onClick={() => navigate(`event-${gallery.eventId}`)} className="inline-flex items-center gap-1.5 font-medium text-primary-700 hover:underline">
              <CalendarDays size={15} />
              {t('galleries.viewEvent')}
            </button>
          )}
        </div>
        {(gallery.descriptionEn || gallery.descriptionDv) && (
          <p className="mt-4 max-w-3xl whitespace-pre-wrap leading-relaxed text-ink-700">{pick(gallery.descriptionEn, gallery.descriptionDv)}</p>
        )}
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gallery.items.map((item, index) => {
          const caption = pick(item.captionEn, item.captionDv);
          return (
            <figure key={item.id} className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
              {item.kind === 'video' ? (
                <video src={item.url} controls preload="metadata" className="h-56 w-full bg-ink-900" />
              ) : (
                <button onClick={() => setOpen(index)} className="block w-full">
                  <img src={item.url} alt={item.altText || caption} loading="lazy" className="h-56 w-full object-cover" />
                </button>
              )}
              {(caption || item.credit) && (
                <figcaption className="p-4 text-sm text-ink-700">
                  {caption}
                  {item.credit && <span className="mt-1 block text-xs text-ink-400">{t('galleries.credit', { name: item.credit })}</span>}
                </figcaption>
              )}
            </figure>
          );
        })}
      </div>

      {current && open !== null && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4" dir="ltr">
          <div className="flex justify-end">
            <button onClick={() => setOpen(null)} aria-label={t('galleries.close')} className={controlClass}><X size={20} /></button>
          </div>
          <div className="flex min-h-0 flex-1 items-center gap-3">
            <button onClick={() => setOpen((open - 1 + count) % count)} aria-label={t('galleries.previous')} className={controlClass}><ChevronLeft size={20} /></button>
            <div className="flex h-full min-w-0 flex-1 items-center justify-center">
              {current.kind === 'video' ? (
                <video src={current.url} controls className="max-h-full max-w-full" />
              ) : (
                <img src={current.url} alt={current.altText || pick(current.captionEn, current.captionDv)} className="max-h-full max-w-full object-contain" />
              )}
            </div>
            <button onClick={() => setOpen((open + 1) % count)} aria-label={t('galleries.next')} className={controlClass}><ChevronRight size={20} /></button>
          </div>
          <p className="mt-3 min-h-5 text-center text-sm text-white" dir="auto">{pick(current.captionEn, current.captionDv)}</p>
        </div>
      )}
    </div>
  );
}
