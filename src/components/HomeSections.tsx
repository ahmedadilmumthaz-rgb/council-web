import { ArrowUpRight, CalendarDays, FileText, Gavel, HandHelping, HardHat, Images, Megaphone, Network, Newspaper, Users } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import { navigate, type Route } from '../lib/router';
import type { StringKey } from '../lib/strings';
import type { Announcement, Event, Gallery, NewsArticle, Sitting } from '../lib/types';

export interface HomeUpdates {
  announcements: Announcement[];
  news: NewsArticle[];
  sittings: Sitting[];
  events: Event[];
  galleries: Gallery[];
}

const LINKS: { route: Route; label: StringKey; icon: typeof Users }[] = [
  { route: 'announcements', label: 'nav.announcements', icon: Megaphone },
  { route: 'sittings', label: 'nav.sittings', icon: Gavel },
  { route: 'council', label: 'nav.council', icon: Users },
  { route: 'structure', label: 'nav.structure', icon: Network },
  { route: 'services', label: 'services.title', icon: HandHelping },
  { route: 'documents', label: 'nav.documents', icon: FileText },
  { route: 'projects', label: 'nav.projects', icon: HardHat },
  { route: 'galleries', label: 'galleries.title', icon: Images },
];

const CARD = 'rounded-2xl border border-ink-100 bg-white shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover';

export function QuickLinks() {
  const { t } = useLang();

  return (
    <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
      <h2 className="text-center font-display text-2xl font-bold tracking-tight text-ink-900">{t('home.quick.title')}</h2>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LINKS.map(({ route, label, icon: Icon }) => (
          <button key={route} onClick={() => navigate(route)} className={`group flex flex-col items-center gap-3 p-5 text-center ${CARD}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
              <Icon size={22} />
            </span>
            <span className="text-sm font-semibold text-ink-900 group-hover:text-primary-700">{t(label)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Header({ title, route }: { title: string; route: Route }) {
  const { t } = useLang();

  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900">{title}</h2>
      <button onClick={() => navigate(route)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-card ring-1 ring-ink-100 transition-all hover:shadow-card-hover">
        {t('home.viewAll')}
        <ArrowUpRight size={15} />
      </button>
    </div>
  );
}

/** Today's date where the visitor is, in the same form as stored dates. */
function today(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function LatestUpdates({ announcements, news, sittings, events, galleries }: HomeUpdates) {
  const { t, pick, lang } = useLang();
  const now = today();
  const upcoming = events
    .filter((e) => e.eventDate >= now)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .slice(0, 3);
  const photos = galleries
    .flatMap((gallery) => gallery.items.filter((item) => item.kind === 'image').map((item) => ({ gallery, item })))
    .slice(0, 8);

  return (
    <>
      {(announcements.length > 0 || sittings.length > 0) && (
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-14 sm:px-6 lg:grid-cols-3">
          {announcements.length > 0 && (
            <div className="min-w-0 lg:col-span-2">
              <Header title={t('home.ann.title')} route="announcements" />
              <ul className="mt-6 space-y-3">
                {announcements.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <button onClick={() => navigate(`announcement-${a.id}`)} className={`group block w-full px-5 py-4 text-start ${CARD}`}>
                      <span className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                        <span className="text-accent-600">{t(`announcements.tab.${a.type}` as StringKey)}</span>
                        <span>{formatDate(a.publishedDate, lang)}</span>
                        {a.deadline && (
                          <span className={`rounded-full px-2 py-0.5 ${a.deadline.slice(0, 10) >= now ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'}`}>
                            {a.deadline.slice(0, 10) >= now ? t('home.deadline', { date: formatDate(a.deadline.slice(0, 10), lang) }) : t('home.closed')}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block font-display text-[16px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                        {pick(a.titleEn, a.titleDv)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sittings.length > 0 && (
            <div className="min-w-0">
              <Header title={t('home.sittings.title')} route="sittings" />
              <ul className="mt-6 divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white shadow-card">
                {sittings.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <button onClick={() => navigate(`sitting-${s.id}`)} className="group block w-full px-5 py-4 text-start">
                      <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-400">
                        {t(`gov.body.${s.body}` as StringKey)} · {formatDate(s.date, lang)}
                      </span>
                      <span className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                        {pick(s.titleEn, s.titleDv)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {news.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Header title={t('home.news.title')} route="news" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {news.slice(0, 3).map((article) => (
              <button key={article.id} onClick={() => navigate(`news-${article.id}`)} className={`group flex flex-col p-5 text-start ${CARD}`}>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-50 text-accent-700">
                  <Newspaper size={20} />
                </span>
                <span className="mt-4 text-[11px] font-medium uppercase tracking-wide text-ink-400">{formatDate(article.publishedDate, lang)}</span>
                <span className="mt-1 font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(article.titleEn, article.titleDv)}
                </span>
                <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-500">{pick(article.summaryEn, article.summaryDv)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Header title={t('home.events.title')} route="events" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {upcoming.map((event) => (
              <button key={event.id} onClick={() => navigate(`event-${event.id}`)} className={`group flex gap-4 p-5 text-start ${CARD}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-success-50 text-success-600">
                  <CalendarDays size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-400">{formatDate(event.eventDate, lang)}</span>
                  <span className="mt-1 block font-display text-[16px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                    {pick(event.titleEn, event.titleDv)}
                  </span>
                  {event.location && <span className="mt-1 block text-sm text-ink-500">{event.location}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Header title={t('home.gallery.title')} route="galleries" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map(({ gallery, item }) => (
              <button key={item.id} onClick={() => navigate(`gallery-${gallery.id}`)} className="group aspect-[4/3] overflow-hidden rounded-2xl bg-primary-50 shadow-card">
                <img
                  src={item.url}
                  alt={item.altText || pick(gallery.titleEn, gallery.titleDv)}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
