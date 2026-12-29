import { useMemo } from 'react';
import { ArrowUpRight, CalendarDays, Megaphone, Paperclip } from 'lucide-react';
import { isPublicNotice } from '../lib/contentTypes';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import { navigate } from '../lib/router';
import type { StringKey } from '../lib/strings';
import type { Announcement } from '../lib/types';
import { PageHero } from '../components/PageHero';
import { ErrorState } from './LoadingState';

export function PublicNoticesPage({ announcements }: { announcements: Announcement[] }) {
  const { t, pick, lang } = useLang();
  const notices = useMemo(() => announcements.filter((item) => isPublicNotice(item.type)), [announcements]);
  const today = new Date().toLocaleDateString('en-CA');

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="announcements" tone="accent" title={t('notices.title')} subtitle={t('notices.subtitle')} />

      {notices.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('notices.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {notices.map((notice) => {
            const deadline = (notice.registrationDeadline || notice.deadline)?.slice(0, 10) ?? null;
            const isOpen = deadline ? deadline >= today : false;
            const attachments = notice.attachments?.length ?? 0;
            const summary = pick(notice.summaryEn, notice.summaryDv);
            return (
              <button
                key={notice.id}
                type="button"
                onClick={() => navigate(`announcement-${notice.id}`)}
                className="group flex flex-col rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-warning-700 ring-1 ring-warning-200">
                    <Megaphone size={12} />
                    {t(`announcements.tab.${notice.type}` as StringKey)}
                  </span>
                  {deadline && (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        isOpen ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'
                      }`}
                    >
                      {isOpen ? t('home.deadline', { date: formatDate(deadline, lang) }) : t('home.closed')}
                    </span>
                  )}
                  <span className="ms-auto inline-flex items-center gap-1 text-[11px] text-ink-400">
                    <CalendarDays size={12} />
                    {formatDate(notice.publishedDate, lang)}
                  </span>
                </div>

                <h2 className="mt-3 font-display text-[18px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(notice.titleEn, notice.titleDv)}
                </h2>
                {summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-500">{summary}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-2 pt-1 text-xs text-ink-400">
                  <span className="font-medium text-ink-500">{notice.announcementNumber}</span>
                  {attachments > 0 && (
                    <span className="inline-flex items-center gap-1 text-primary-600">
                      <Paperclip size={12} />
                      {t('home.ann.attachments', { count: attachments })}
                    </span>
                  )}
                  <span className="ms-auto inline-flex items-center gap-1 font-semibold text-primary-700">
                    {t('home.ann.readMore')}
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
