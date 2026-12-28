import { Film, Images } from 'lucide-react';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Gallery } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function GalleryCards({ galleries }: { galleries: Gallery[] }) {
  const { t, pick, lang } = useLang();

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {galleries.map((gallery) => {
        const cover = gallery.items.find((item) => item.kind === 'image');
        return (
          <button
            key={gallery.id}
            onClick={() => navigate(`gallery-${gallery.id}`)}
            className="group flex flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <span className="flex h-44 w-full items-center justify-center bg-primary-50 text-primary-700">
              {cover ? (
                <img src={cover.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : gallery.items.length > 0 ? (
                <Film size={32} />
              ) : (
                <Images size={32} />
              )}
            </span>
            <span className="flex flex-col p-5">
              <span className="font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                {pick(gallery.titleEn, gallery.titleDv)}
              </span>
              <span className="mt-2 text-xs font-medium text-ink-400">
                {formatDate(gallery.date, lang)} · {t('galleries.itemCount', { count: gallery.items.length })}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function GalleriesPage({ galleries }: { galleries: Gallery[] }) {
  const { t } = useLang();

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="galleries" title={t('galleries.title')} subtitle={t('galleries.subtitle')} />

      <div className="mt-8">
        {galleries.length === 0 ? <ErrorState message={t('galleries.empty')} /> : <GalleryCards galleries={galleries} />}
      </div>
    </div>
  );
}
