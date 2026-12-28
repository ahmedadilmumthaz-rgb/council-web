import { Calendar, FileText, ChevronLeft, Download } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import type { Announcement } from '../lib/types';
import { useLang } from '../lib/i18n';
import { ErrorState } from './LoadingState';

export function AnnouncementDetail({ announcement }: { announcement: Announcement }) {
  const { t, pick, lang } = useLang();

  if (!announcement) {
    return <ErrorState message={t('announcements.notFound')} />;
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('announcements')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-accent-700"
      >
        <ChevronLeft size={16} />
        {t('announcements.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-700">
              {t(`announcements.tab.${announcement.type}`)}
            </span>
            <span className="text-sm text-ink-400">{announcement.announcementNumber}</span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            {pick(announcement.titleEn, announcement.titleDv)}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-ink-500">
            <span className="flex items-center gap-2">
              <Calendar size={16} />
              {formatDate(announcement.publishedDate, lang)}
            </span>
          </div>
        </header>

        <div className="mt-8 prose prose-ink max-w-none">
          {pick(announcement.bodyEn, announcement.bodyDv).split('\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        {announcement.attachments.length > 0 && (
          <div className="mt-10 border-t border-ink-100 pt-8">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-ink-900">
              <FileText size={20} className="text-accent-600" />
              {t('detail.attachments')}
            </h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {announcement.attachments.map((file) => (
                <li key={file.id}>
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-ink-100 p-3 text-sm hover:border-accent-200 hover:bg-accent-50 transition-colors"
                  >
                    <Download size={16} className="text-ink-400" />
                    <span className="flex-1 truncate">{file.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  );
}
