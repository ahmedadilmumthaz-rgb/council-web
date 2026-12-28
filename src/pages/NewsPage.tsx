import { useMemo, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { NewsArticle, NewsCategory } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function NewsPage({ articles }: { articles: NewsArticle[] }) {
  const { t, pick, lang } = useLang();
  const [category, setCategory] = useState<'all' | NewsCategory>('all');

  const filtered = useMemo(() => articles.filter((a) => category === 'all' || a.category === category), [articles, category]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="news" tone="accent" title={t('news.title')} subtitle={t('news.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', 'general', 'council', 'development', 'community', 'event', 'visit'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                category === value ? 'bg-white text-accent-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {value === 'all' ? t('news.tab.all') : t((`news.category.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {filtered.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('news.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <button
              key={article.id}
              onClick={() => navigate(`news-${article.id}`)}
              className="group flex flex-col rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-50 text-accent-700">
                <Newspaper size={20} />
              </span>
              <span className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                <span className="text-ink-600">{t((`news.category.${article.category}`) as never)}</span>
                <span>·</span>
                <span>{formatDate(article.publishedDate, lang)}</span>
              </span>
              <span className="mt-1.5 font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-accent-700">
                {pick(article.titleEn, article.titleDv)}
              </span>
              {(article.summaryEn || article.summaryDv) && (
                <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-500">{pick(article.summaryEn, article.summaryDv)}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
