import {
  Scale,
  FileText,
  BookOpen,
  ArrowRight,
  Megaphone,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { SECTOR_EMOJI, PROJECT_STATUS_STYLE, PROJECT_BAR_COLOR } from '../lib/format';
import type { PageContent, Publication, Project } from '../lib/types';
import { useLang } from '../lib/i18n';
import { pageCopy } from '../lib/pageCopy';
import { HeroMedia, heroHeightClass, useHero } from '../components/PageHero';
import type { StringKey } from '../lib/strings';
import { LatestUpdates, QuickLinks, type HomeUpdates } from '../components/HomeSections';

const HERO_IMG =
  'https://images.pexels.com/photos/7914465/pexels-photo-7914465.jpeg?auto=compress&cs=tinysrgb&w=1600';

const HERO_STATS = [
  { labelKey: 'home.stat.islands', valueKey: 'home.stat.islands.value' },
  { labelKey: 'home.stat.delivered', valueKey: 'home.stat.delivered.value' },
  { labelKey: 'home.stat.records', valueKey: 'home.stat.records.value' },
] as const;

function CategoryIcon({ category }: { category: string }) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
        category === 'law'
          ? 'bg-primary-50 text-primary-700'
          : category === 'regulation'
            ? 'bg-accent-50 text-accent-600'
            : 'bg-success-50 text-success-600'
      }`}
    >
      {category === 'law' ? (
        <Scale size={19} />
      ) : category === 'regulation' ? (
        <FileText size={19} />
      ) : (
        <Megaphone size={19} />
      )}
    </span>
  );
}

export function HomePage({
  pubs,
  projects,
  content,
  ...updates
}: HomeUpdates & {
  pubs: Publication[];
  projects: Project[];
  content: PageContent;
}) {
  const { t, pick, lang } = useLang();
  const c = (key: StringKey) => pageCopy(content, lang, t, key);
  const hero = useHero('home');
  const textStyle = hero?.textColor ? { color: hero.textColor } : undefined;

  const latest = pubs.slice(0, 4);
  const inProgress = projects
    .filter((p) => p.status !== 'completed')
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 3);
  const consultation = pubs.find((p) => p.status === 'open_consultation');

  return (
    <div className="animate-fade-up">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div
          className={`relative flex flex-col justify-end overflow-hidden rounded-3xl shadow-card ${heroHeightClass(hero)}`}
          style={hero?.background ? { background: hero.background } : undefined}
        >
          {hero && (hero.mode !== 'none' || hero.background) ? (
            <HeroMedia hero={hero} />
          ) : (
            <>
              <img
                src={HERO_IMG}
                alt={c('home.heroAlt')}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-primary-950/95 via-primary-950/80 to-primary-900/40" />
            </>
          )}
          <div className="relative px-6 py-14 sm:px-12 sm:py-20 lg:py-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-medium text-white backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-300" />
              {c('home.badge')}
            </span>
            <h1 className="mt-6 max-w-2xl font-title text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl" style={textStyle}>
              {c('home.title')}
            </h1>
            <p className="mt-5 max-w-xl font-subtitle text-base leading-relaxed text-primary-100" style={textStyle}>
              {c('home.subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('publications')}
                className="inline-flex items-center gap-2 rounded-full bg-accent-400 px-6 py-3 text-sm font-semibold text-primary-950 shadow-card transition-all hover:bg-accent-300 hover:shadow-card-hover"
              >
                <BookOpen size={16} />
                {c('home.browse')}
              </button>
              <button
                onClick={() => navigate('projects')}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                {c('home.projects')}
                <ArrowRight size={16} className="rtl:rotate-180" />
              </button>
            </div>
            <div className="mt-10 flex flex-wrap gap-8 border-t border-white/15 pt-6">
              {HERO_STATS.map((s) => (
                <div key={s.labelKey}>
                  <p className="font-display text-2xl font-bold text-white">{c(s.valueKey)}</p>
                  <p className="text-xs text-primary-200">{c(s.labelKey)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <QuickLinks />
      <LatestUpdates {...updates} />

      {/* Latest publications */}
      {latest.length > 0 && (
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900">
              {c('home.latest.title')}
            </h2>
            <p className="mt-1 text-sm text-ink-500">{c('home.latest.subtitle')}</p>
          </div>
          <button
            onClick={() => navigate('publications')}
            className="hidden items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-card ring-1 ring-ink-100 transition-all hover:shadow-card-hover sm:inline-flex"
          >
            {c('home.latest.viewAll')}
            <ArrowUpRight size={15} />
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {latest.map((p) => (
            <button
              key={p.id}
              onClick={() => navigate(`publication-${p.id}`)}
              className="group flex gap-4 rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <CategoryIcon category={p.category} />
              <span className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  {p.docNumber} · {formatDate(p.publishedDate, lang)}
                </span>
                <span className="mt-1 block font-display text-[16px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(p.titleEn, p.titleDv)}
                </span>
                <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-ink-500">
                  {pick(p.summaryEn, p.summaryDv)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
      )}

      {/* Projects strip */}
      {inProgress.length > 0 && (
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="rounded-3xl bg-primary-950 p-6 shadow-card sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                {c('home.works.title')}
              </h2>
              <p className="mt-1 text-sm text-primary-200">{c('home.works.subtitle')}</p>
            </div>
            <button
              onClick={() => navigate('projects')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary-800 transition-colors hover:bg-primary-50"
            >
              {c('home.works.fullRegister')}
              <ChevronRight size={15} className="rtl:rotate-180" />
            </button>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {inProgress.map((pr) => (
              <button
                key={pr.id}
                onClick={() => navigate('projects')}
                className="rounded-2xl bg-white/[0.07] p-5 text-start ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/[0.12]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-primary-200">
                    {SECTOR_EMOJI[pr.sector]} {t(`sector.${pr.sector}`)}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PROJECT_STATUS_STYLE[pr.status]}`}
                  >
                    {t(`projectStatus.${pr.status}`)}
                  </span>
                </div>
                <p className="mt-3 font-display text-[15px] font-semibold leading-snug text-white">
                  {pick(pr.titleEn, pr.titleDv)}
                </p>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-primary-200">
                    <span>{pick(pr.districtEn, pr.districtDv)}</span>
                    <span>{pr.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full rounded-full ${PROJECT_BAR_COLOR[pr.status]}`}
                      style={{ width: `${pr.progress}%` }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Consultation banner */}
      {consultation && (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-start gap-6 rounded-3xl border border-warning-200 bg-gradient-to-br from-warning-50 to-accent-50 p-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-warning-100 px-3 py-1 text-xs font-semibold text-warning-800">
                <Megaphone size={13} />
                {c('home.consultation.badge')}
              </span>
              <p className="mt-3 font-display text-xl font-bold text-ink-900">
                {pick(consultation.titleEn, consultation.titleDv)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                {pick(consultation.summaryEn, consultation.summaryDv)}
              </p>
            </div>
            <button
              onClick={() => navigate(`publication-${consultation.id}`)}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary-700 px-6 py-3 text-sm font-semibold text-white shadow-card transition-all hover:bg-primary-800 hover:shadow-card-hover"
            >
              {c('home.consultation.cta')}
              <ArrowRight size={16} className="rtl:rotate-180" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

