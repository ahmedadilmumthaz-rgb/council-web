import { useEffect, useState } from 'react';
import { ArrowLeft, User } from 'lucide-react';
import { fetchNewsArticle } from '../lib/api';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { NewsArticle } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

export function NewsDetailPage({ id }: { id: string }) {
  const { t, pick, lang } = useLang();
  const [article, setArticle] = useState<NewsArticle | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchNewsArticle(id)
      .then((row) => {
        if (active) setArticle(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <ErrorState message={t('news.notFound')} />;
  if (!article) return <LoadingState label={t('loading.default')} />;

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('news')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-accent-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('news.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
            <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-[10px] font-semibold text-accent-700">
              {t((`news.category.${article.category}`) as never)}
            </span>
            <span>{formatDate(article.publishedDate, lang)}</span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(article.titleEn, article.titleDv)}</h1>
          {article.author && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-500">
              <User size={14} />
              {article.author}
            </p>
          )}
        </header>
        {(article.summaryEn || article.summaryDv) && (
          <p className="mt-6 rounded-2xl bg-accent-50 p-5 font-subtitle text-sm leading-relaxed text-accent-900">
            {pick(article.summaryEn, article.summaryDv)}
          </p>
        )}
        {(article.bodyEn || article.bodyDv) && (
          <pre className="mt-6 whitespace-pre-wrap font-sans text-[15px] leading-relaxed text-ink-700">
            {pick(article.bodyEn, article.bodyDv)}
          </pre>
        )}
      </article>
    </div>
  );
}
