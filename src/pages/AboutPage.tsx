import { Landmark, ScrollText, ShieldCheck } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { pageCopy } from '../lib/pageCopy';
import type { StringKey } from '../lib/strings';
import type { PageContent } from '../lib/types';
import { PageHero } from '../components/PageHero';

export function AboutPage({ content }: { content: PageContent }) {
  const { t, lang } = useLang();
  const c = (key: StringKey) => pageCopy(content, lang, t, key);

  const cards = [
    {
      icon: ScrollText,
      title: c('about.gazette.title'),
      body: c('about.gazette.body'),
      tint: 'bg-primary-50 text-primary-700',
    },
    {
      icon: Landmark,
      title: c('about.works.title'),
      body: c('about.works.body'),
      tint: 'bg-accent-50 text-accent-600',
    },
    {
      icon: ShieldCheck,
      title: c('about.honest.title'),
      body: c('about.honest.body'),
      tint: 'bg-success-50 text-success-600',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="about" title={c('about.title')} subtitle={c('about.subtitle')} />

      <div className="mt-8 rounded-2xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <div className="space-y-5 text-[15px] leading-relaxed text-ink-600">
          <p className="whitespace-pre-line">{c('about.p1')}</p>
          <p className="whitespace-pre-line">{c('about.p2')}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map(({ icon: Icon, title, body, tint }) => (
          <div key={title} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tint}`}>
              <Icon size={18} />
            </span>
            <p className="mt-3 font-display text-base font-bold text-ink-900">{title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-warning-200 bg-warning-50 p-6 text-sm leading-relaxed text-ink-700">
        {c('about.corrections')}
      </div>
    </div>
  );
}

