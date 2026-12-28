import { useMemo, useState } from 'react';
import { Search, Scale, FileText, Megaphone, ChevronRight } from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate, PUB_STATUS_STYLE } from '../lib/format';
import type { Publication } from '../lib/types';
import { useLang } from '../lib/i18n';
import type { StringKey } from '../lib/strings';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

const CATEGORY_TABS: { key: 'all' | Publication['category']; labelKey: StringKey }[] = [
  { key: 'all', labelKey: 'pubs.tab.all' },
  { key: 'law', labelKey: 'pubs.tab.law' },
  { key: 'regulation', labelKey: 'pubs.tab.regulation' },
  { key: 'guideline', labelKey: 'pubs.tab.guideline' },
];

function CategoryIcon({ category }: { category: string }) {
  return (
    <span
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
        category === 'law'
          ? 'bg-primary-50 text-primary-700'
          : category === 'regulation'
            ? 'bg-accent-50 text-accent-600'
            : 'bg-success-50 text-success-600'
      }`}
    >
      {category === 'law' ? (
        <Scale size={20} />
      ) : category === 'regulation' ? (
        <FileText size={20} />
      ) : (
        <Megaphone size={20} />
      )}
    </span>
  );
}

export function PublicationsPage({ pubs }: { pubs: Publication[] }) {
  const { t, pick, lang } = useLang();
  const [tab, setTab] = useState<(typeof CATEGORY_TABS)[number]['key']>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pubs.filter((p) => {
      if (tab !== 'all' && p.category !== tab) return false;
      if (!q) return true;
      return (
        p.titleEn.toLowerCase().includes(q) ||
        p.titleDv.toLowerCase().includes(q) ||
        p.docNumber.toLowerCase().includes(q) ||
        p.summaryEn.toLowerCase().includes(q) ||
        p.summaryDv.toLowerCase().includes(q) ||
        p.tagsEn.some((tag) => tag.toLowerCase().includes(q)) ||
        p.tagsDv.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [pubs, tab, query]);

  if (pubs.length === 0) {
    return <ErrorState message={t('pubs.empty')} />;
  }

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="publications" title={t('pubs.title')} subtitle={t('pubs.subtitle')}>
        <div className="relative mt-8 max-w-md">
          <Search
            size={17}
            className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('pubs.search')}
            className="w-full rounded-full border border-white/20 bg-white py-2.5 pe-4 ps-11 text-sm text-ink-900 placeholder:text-ink-400 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-200"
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
                ? 'bg-primary-700 text-white shadow-card'
                : 'bg-white text-ink-600 ring-1 ring-ink-100 hover:text-primary-700'
            }`}
          >
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white py-16 text-center text-ink-500">
          {t('pubs.noMatch')}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => navigate(`publication-${p.id}`)}
              className="group flex gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <CategoryIcon category={p.category} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="text-ink-600">{p.docNumber}</span>
                  <span>·</span>
                  <span>{t(`category.${p.category}`)}</span>
                </span>
                <span className="mt-1.5 block font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(p.titleEn, p.titleDv)}
                </span>
                <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-ink-500">
                  {pick(p.summaryEn, p.summaryDv)}
                </span>
                <span className="mt-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PUB_STATUS_STYLE[p.status]}`}
                  >
                    {t(`pubStatus.${p.status}`)}
                  </span>
                  <span className="text-[11px] text-ink-400">
                    {formatDate(p.publishedDate, lang)}
                  </span>
                  <ChevronRight
                    size={16}
                    className="ms-auto text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-700 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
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

