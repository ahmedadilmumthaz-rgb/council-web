import { Calendar, ChevronLeft, Download, FileText } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import { navigate } from '../lib/router';
import type { Report } from '../lib/types';

export function ReportDetailPage({ report }: { report: Report | undefined }) {
  const { t, pick, lang } = useLang();

  if (!report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-center text-sm text-ink-500 shadow-card">
          {t('reports.notFound')}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={() => navigate('reports')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ChevronLeft size={16} className="rtl:rotate-180" />
        {t('reports.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-700">
              {t('reports.title')}
            </span>
            <span className="rounded-full bg-ink-50 px-3 py-1 text-xs font-semibold text-ink-600">
              {t((`gov.reportType.${report.type}`) as never)}
            </span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            {pick(report.titleEn, report.titleDv)}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-500">
            <span className="flex items-center gap-2">
              <Calendar size={16} />
              {formatDate(report.periodStart, lang)}
              {report.periodEnd ? ` – ${formatDate(report.periodEnd, lang)}` : ''}
            </span>
            <span className="flex items-center gap-2">
              <FileText size={16} />
              {t('detail.published')}: {formatDate(report.publishedDate, lang)}
            </span>
          </div>
        </header>

        {(report.summaryEn || report.summaryDv) && (
          <p className="mt-6 rounded-2xl bg-sand-100 p-5 text-sm leading-relaxed text-ink-700">
            {pick(report.summaryEn, report.summaryDv)}
          </p>
        )}

        {report.file ? (
          <a
            href={report.file.url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
          >
            <Download size={16} />
            {t('reports.download')}
          </a>
        ) : (
          <p className="mt-8 text-sm text-ink-400">{t('documents.noFile')}</p>
        )}
      </article>
    </div>
  );
}
