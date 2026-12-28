import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { Document, DocumentCategory } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function DocumentsPage({ documents }: { documents: Document[] }) {
  const { t, pick, lang } = useLang();
  const [category, setCategory] = useState<'all' | DocumentCategory>('all');

  const filtered = useMemo(() => documents.filter((d) => category === 'all' || d.category === category), [documents, category]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="documents" title={t('documents.title')} subtitle={t('documents.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', 'guideline', 'regulation', 'policy', 'council_publication', 'wdc_publication', 'form', 'circular', 'official_notice', 'manual', 'other'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                category === value ? 'bg-white text-primary-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {value === 'all' ? t('documents.category.all') : t((`gov.docCategory.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {filtered.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('documents.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {filtered.map((doc) => (
            <div key={doc.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <FileText size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold text-ink-900">{pick(doc.titleEn, doc.titleDv)}</p>
                  <p className="mt-1 text-xs text-ink-500">{t((`gov.docCategory.${doc.category}`) as never)} · {formatDate(doc.documentDate, lang)}</p>
                  {(doc.descriptionEn || doc.descriptionDv) && (
                    <p className="mt-2 line-clamp-2 text-sm text-ink-600">{pick(doc.descriptionEn, doc.descriptionDv)}</p>
                  )}
                </div>
              </div>
              {doc.file ? (
                <a
                  href={doc.file.url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
                >
                  <Download size={15} />
                  {t('documents.download')}
                </a>
              ) : (
                <span className="mt-3 inline-block text-xs text-ink-400">{t('documents.noFile')}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
