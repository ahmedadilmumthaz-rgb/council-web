import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  FileText,
  Gavel,
  HandHelping,
  HardHat,
  Images,
  Megaphone,
  Network,
  Newspaper,
  Paperclip,
  Users,
} from 'lucide-react';
import { isPublicNotice } from '../lib/contentTypes';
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

function announcementDeadline(a: Announcement): string | null {
  const value = a.registrationDeadline || a.deadline;
  return value ? value.slice(0, 10) : null;
}

/** Large featured card for the latest official announcement. */
function FeaturedAnnouncement({ announcement: a }: { announcement: Announcement }) {
  const { t, pick, lang } = useLang();
  const now = today();
  const deadline = announcementDeadline(a);
  const attachments = a.attachments?.length ?? 0;
  const summary = pick(a.summaryEn, a.summaryDv);
  const isOpen = deadline ? deadline >= now : false;

  return (
    <button
      type="button"
      onClick={() => navigate(`announcement-${a.id}`)}
      className="group relative block w-full overflow-hidden rounded-3xl border border-accent-100 bg-gradient-to-br from-accent-50 via-white to-primary-50 p-6 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover sm:p-8"
    >
      <span className="pointer-events-none absolute -end-12 -top-12 h-44 w-44 rounded-full bg-accent-200/45 blur-2xl" />
      <span className="pointer-events-none absolute -bottom-14 -start-10 h-40 w-40 rounded-full bg-primary-200/35 blur-2xl" />

      <span className="relative flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-700 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
          <Megaphone size={12} />
          {t('home.ann.featured')}
        </span>
        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-700 ring-1 ring-accent-100">
          {t(`announcements.tab.${a.type}` as StringKey)}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-500">
          <CalendarDays size={13} />
          {formatDate(a.publishedDate, lang)}
        </span>
        {deadline && (
          <span
            className={`ms-auto inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              isOpen ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'
            }`}
          >
            {isOpen ? t('home.deadline', { date: formatDate(deadline, lang) }) : t('home.closed')}
          </span>
        )}
      </span>

      <span className="relative mt-4 block max-w-2xl font-display text-2xl font-bold leading-tight text-ink-900 group-hover:text-accent-800 sm:text-3xl">
        {pick(a.titleEn, a.titleDv)}
      </span>
      {summary && (
        <span className="relative mt-3 line-clamp-3 block max-w-2xl text-sm leading-relaxed text-ink-600 sm:text-base">
          {summary}
        </span>
      )}

      <span className="relative mt-5 flex flex-wrap items-center gap-3">
        {attachments > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 shadow-sm ring-1 ring-primary-100">
            <Paperclip size={13} />
            {t('home.ann.attachments', { count: attachments })}
          </span>
        )}
        {a.announcementNumber && (
          <span className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{a.announcementNumber}</span>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors group-hover:bg-accent-800">
          {t('home.ann.readMore')}
          <ArrowUpRight size={15} />
        </span>
      </span>
    </button>
  );
}

function AnnouncementRow({ announcement: a }: { announcement: Announcement }) {
  const { t, pick, lang } = useLang();
  const attachments = a.attachments?.length ?? 0;
  const summary = pick(a.summaryEn, a.summaryDv);

  return (
    <button
      type="button"
      onClick={() => navigate(`announcement-${a.id}`)}
      className={`group flex w-full items-start gap-4 px-5 py-4 text-start ${CARD}`}
    >
      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
        <Megaphone size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-wide text-ink-400">
          <span className="text-accent-700">{t(`announcements.tab.${a.type}` as StringKey)}</span>
          <span>·</span>
          <span>{formatDate(a.publishedDate, lang)}</span>
          {attachments > 0 && (
            <span className="inline-flex items-center gap-1 text-primary-600">
              <Paperclip size={11} />
              {t('home.ann.attachments', { count: attachments })}
            </span>
          )}
        </span>
        <span className="mt-1 block font-display text-[16px] font-semibold leading-snug text-ink-900 group-hover:text-accent-800">
          {pick(a.titleEn, a.titleDv)}
        </span>
        {summary && <span className="mt-1 line-clamp-2 block text-sm text-ink-500">{summary}</span>}
      </span>
      <ChevronRight size={16} className="mt-1 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-700 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
    </button>
  );
}

export function LatestUpdates({ announcements, news, sittings, events, galleries }: HomeUpdates) {
  const { t, pick, lang } = useLang();
  const now = today();
  const officialAnnouncements = announcements.filter((a) => !isPublicNotice(a.type));
  const publicNotices = announcements.filter((a) => isPublicNotice(a.type));
  const featuredAnnouncement = officialAnnouncements[0];
  const moreAnnouncements = officialAnnouncements.slice(1, 5);
  const upcoming = events
    .filter((e) => e.eventDate >= now)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .slice(0, 3);
  const photos = galleries
    .flatMap((gallery) => gallery.items.filter((item) => item.kind === 'image').map((item) => ({ gallery, item })))
    .slice(0, 8);

  return (
    <>
      {(officialAnnouncements.length > 0 || sittings.length > 0) && (
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-14 sm:px-6 lg:grid-cols-3">
          {officialAnnouncements.length > 0 && (
            <div className="min-w-0 lg:col-span-2">
              <Header title={t('home.ann.title')} route="announcements" />
              {featuredAnnouncement && (
                <div className="mt-6">
                  <FeaturedAnnouncement announcement={featuredAnnouncement} />
                </div>
              )}
              {moreAnnouncements.length > 0 && (
                <ul className="mt-4 space-y-3">
                  {moreAnnouncements.map((a) => (
                    <li key={a.id}>
                      <AnnouncementRow announcement={a} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {sittings.length > 0 && (
            <div className="min-w-0">
              <Header title={t('home.sittings.title')} route="sittings" />
              <ul className="mt-6 divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white shadow-card">
                {sittings.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => navigate(`sitting-${s.id}`)} className="group block w-full px-5 py-4 text-start">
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

      {publicNotices.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Header title={t('home.notices.title')} route="public-notices" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {publicNotices.slice(0, 3).map((a) => {
              const summary = pick(a.summaryEn, a.summaryDv);
              const deadline = announcementDeadline(a);
              const isOpen = deadline ? deadline >= now : false;
              const attachments = a.attachments?.length ?? 0;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => navigate(`announcement-${a.id}`)}
                  className={`group flex flex-col p-5 text-start ${CARD}`}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-warning-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-warning-700 ring-1 ring-warning-200">
                      {t(`announcements.tab.${a.type}` as StringKey)}
                    </span>
                    {deadline && (
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isOpen ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'}`}>
                        {isOpen ? t('home.deadline', { date: formatDate(deadline, lang) }) : t('home.closed')}
                      </span>
                    )}
                  </span>
                  <span className="mt-3 font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                    {pick(a.titleEn, a.titleDv)}
                  </span>
                  {summary && <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-500">{summary}</span>}
                  <span className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-ink-400">
                    <span>{formatDate(a.publishedDate, lang)}</span>
                    {attachments > 0 && (
                      <span className="inline-flex items-center gap-1 text-primary-600">
                        <Paperclip size={12} />
                        {t('home.ann.attachments', { count: attachments })}
                      </span>
                    )}
                    <span className="ms-auto inline-flex items-center gap-1 font-semibold text-primary-700">
                      {t('home.ann.readMore')}
                      <ArrowUpRight size={13} />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {news.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <Header title={t('home.news.title')} route="news" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {news.slice(0, 3).map((article) => (
              <button key={article.id} type="button" onClick={() => navigate(`news-${article.id}`)} className={`group flex flex-col p-5 text-start ${CARD}`}>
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
              <button key={event.id} type="button" onClick={() => navigate(`event-${event.id}`)} className={`group flex gap-4 p-5 text-start ${CARD}`}>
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
              <button key={item.id} type="button" onClick={() => navigate(`gallery-${gallery.id}`)} className="group aspect-[4/3] overflow-hidden rounded-2xl bg-primary-50 shadow-card">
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
