import { useMemo, useState } from 'react';
import { Search, Megaphone, ChevronRight, Paperclip } from 'lucide-react';
import { isPublicNotice } from '../lib/contentTypes';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import type { Announcement, AnnouncementType } from '../lib/types';
import { useLang } from '../lib/i18n';
import type { StringKey } from '../lib/strings';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

// Public notices (applications, deadlines, tenders) have their own page.
const CATEGORY_TABS: { key: 'all' | AnnouncementType; labelKey: StringKey }[] = [
  { key: 'all', labelKey: 'announcements.tab.all' },
  { key: 'general', labelKey: 'announcements.tab.general' },
  { key: 'announcement', labelKey: 'announcements.tab.announcement' },
  { key: 'press_releases', labelKey: 'announcements.tab.press_releases' },
  { key: 'for_rent', labelKey: 'announcements.tab.for_rent' },
  { key: 'seeking_to_rent', labelKey: 'announcements.tab.seeking_to_rent' },
  { key: 'tournaments', labelKey: 'announcements.tab.tournaments' },
];

function CategoryIcon() {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-accent-600">
      <Megaphone size={20} />
    </span>
  );
}

export function AnnouncementsPage({ announcements }: { announcements: Announcement[] }) {
  const { t, pick, lang } = useLang();
  const [tab, setTab] = useState<(typeof CATEGORY_TABS)[number]['key']>('all');
  const [query, setQuery] = useState('');
  const official = useMemo(() => announcements.filter((a) => !isPublicNotice(a.type)), [announcements]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return official.filter((a) => {
      if (tab !== 'all' && a.type !== tab) return false;
      if (!q) return true;
      return (
        a.titleEn.toLowerCase().includes(q) ||
        a.titleDv.toLowerCase().includes(q) ||
        a.announcementNumber.toLowerCase().includes(q) ||
        a.summaryEn.toLowerCase().includes(q) ||
        a.summaryDv.toLowerCase().includes(q) ||
        a.tagsEn.some((tag) => tag.toLowerCase().includes(q)) ||
        a.tagsDv.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [official, tab, query]);

  if (official.length === 0) {
    return <ErrorState message={t('announcements.empty')} />;
  }

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="announcements" tone="accent" title={t('nav.announcements')} subtitle={t('announcements.subtitle')}>
        <div className="relative mt-8 max-w-md">
          <Search
            size={17}
            className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('announcements.search')}
            className="w-full rounded-full border border-white/20 bg-white py-2.5 pe-4 ps-11 text-sm text-ink-900 placeholder:text-ink-400 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-200"
          />
        </div>
      </PageHero>

      <div className="mt-8 flex flex-wrap gap-2">
        {CATEGORY_TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
              tab === item.key
                ? 'bg-accent-700 text-white shadow-card'
                : 'bg-white text-ink-600 ring-1 ring-ink-100 hover:text-accent-700 hover:text-white'
            }`}
          >
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink-200 bg-white py-16 text-center text-ink-500">
          {t('announcements.noMatch')}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((a) => (
            <button
              key={a.id}
              onClick={() => navigate(`announcement-${a.id}`)}
              className="group flex gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <CategoryIcon />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="text-ink-600">{a.announcementNumber}</span>
                  <span>·</span>
                  <span>{t(`announcements.tab.${a.type}`)}</span>
                </span>
                <span className="mt-1.5 block font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-accent-700">
                  {pick(a.titleEn, a.titleDv)}
                </span>
                <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-ink-500">
                  {pick(a.summaryEn, a.summaryDv)}
                </span>
                <span className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-ink-400">
                    {formatDate(a.publishedDate, lang)}
                  </span>
                  {(a.attachments?.length ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-600">
                      <Paperclip size={11} />
                      {a.attachments.length}
                    </span>
                  )}
                  <ChevronRight
                    size={16}
                    className="ms-auto text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-700 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
