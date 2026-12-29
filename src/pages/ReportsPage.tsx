import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import { navigate } from '../lib/router';
import type { Report, ReportType } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function ReportsPage({ reports }: { reports: Report[] }) {
  const { t, pick, lang } = useLang();
  const [type, setType] = useState<'all' | ReportType>('all');

  const filtered = useMemo(() => reports.filter((r) => type === 'all' || r.type === type), [reports, type]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="reports" title={t('reports.title')} subtitle={t('reports.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', 'six_monthly', 'annual', 'development_plan', 'wdc', 'lga', 'project_progress', 'other'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setType(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                type === value ? 'bg-white text-primary-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {value === 'all' ? t('news.tab.all') : t((`gov.reportType.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {filtered.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('reports.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {filtered.map((report) => (
            <div key={report.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <FileText size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => navigate(`report-${report.id}`)}
                    className="text-start font-display font-semibold text-ink-900 hover:text-primary-700 hover:underline"
                  >
                    {pick(report.titleEn, report.titleDv)}
                  </button>
                  <p className="mt-1 text-xs text-ink-500">
                    {t((`gov.reportType.${report.type}`) as never)} · {formatDate(report.periodStart, lang)}
                    {report.periodEnd ? ` – ${formatDate(report.periodEnd, lang)}` : ''}
                  </p>
                  {(report.summaryEn || report.summaryDv) && (
                    <p className="mt-2 line-clamp-2 text-sm text-ink-600">{pick(report.summaryEn, report.summaryDv)}</p>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`report-${report.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary-700 ring-1 ring-primary-200 transition-colors hover:bg-primary-50"
                >
                  {t('reports.details')}
                </button>
                {report.file ? (
                  <a
                    href={report.file.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
                  >
                    <Download size={15} />
                    {t('reports.download')}
                  </a>
                ) : (
                  <span className="inline-block text-xs text-ink-400">{t('documents.noFile')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
