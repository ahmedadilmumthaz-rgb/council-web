import {
  Scale,
  FileText,
  Landmark,
  ArrowRight,
  Megaphone,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import { SECTOR_EMOJI, PROJECT_STATUS_STYLE, PROJECT_BAR_COLOR } from '../lib/format';
import type { IslandStat, PageContent, Publication, Project } from '../lib/types';
import { statIcon } from '../lib/statIcons';
import { useLang } from '../lib/i18n';
import { pageCopy } from '../lib/pageCopy';
import { HeroMedia, heroHeightClass, useHero } from '../components/PageHero';
import type { StringKey } from '../lib/strings';
import { LatestUpdates, QuickLinks, type HomeUpdates } from '../components/HomeSections';

const HERO_IMG =
  'https://images.pexels.com/photos/7914465/pexels-photo-7914465.jpeg?auto=compress&cs=tinysrgb&w=1600';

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
  stats,
  ...updates
}: HomeUpdates & {
  pubs: Publication[];
  projects: Project[];
  content: PageContent;
  stats: IslandStat[];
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
          className={`relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[2rem] shadow-card sm:min-h-[32rem] ${heroHeightClass(hero)}`}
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
              <div className="absolute inset-0 bg-gradient-to-tr from-primary-950 via-primary-950/85 to-primary-800/25" />
            </>
          )}
          {(hero && (hero.mode !== 'none' || hero.background)) && (
            <div className="absolute inset-0 bg-gradient-to-t from-primary-950/80 via-primary-950/20 to-transparent" />
          )}
          <div className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-accent-400/25 blur-3xl" />
          <div className="pointer-events-none absolute -start-16 bottom-0 h-64 w-64 rounded-full bg-primary-300/25 blur-3xl" />

          <div className="relative px-6 py-14 sm:px-12 sm:py-20 lg:px-16 lg:py-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-white backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-300" />
              {c('home.badge')}
            </span>
            <h1
              className="mt-6 max-w-3xl font-title text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl"
              style={textStyle}
            >
              {c('home.title')}
            </h1>
            <div className="mt-6 h-1 w-20 rounded-full bg-accent-400" />
            <p className="mt-5 max-w-2xl font-subtitle text-base leading-relaxed text-primary-100 sm:text-lg" style={textStyle}>
              {c('home.subtitle')}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('services')}
                className="inline-flex items-center gap-2 rounded-full bg-accent-400 px-7 py-3.5 text-sm font-semibold text-primary-950 shadow-card transition-all hover:-translate-y-0.5 hover:bg-accent-300 hover:shadow-card-hover"
              >
                <Landmark size={17} />
                {c('home.browse')}
              </button>
              <button
                type="button"
                onClick={() => navigate('council')}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                {c('home.projects')}
                <ArrowRight size={17} className="rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Island statistic cards (controlled in Admin -> Home) */}
      {stats.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6" aria-label="Island statistics">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map((stat) => {
              const Icon = statIcon(stat.icon);
              const description = pick(stat.descriptionEn, stat.descriptionDv);
              return (
                <article
                  key={stat.id}
                  className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
                        {pick(stat.valueEn, stat.valueDv)}
                      </p>
                      <p className="mt-1 text-sm font-semibold leading-snug text-ink-800">
                        {pick(stat.labelEn, stat.labelDv)}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                      <Icon size={20} />
                    </span>
                  </div>
                  {description && <p className="mt-3 text-xs leading-relaxed text-ink-500">{description}</p>}
                </article>
              );
            })}
          </div>
        </section>
      )}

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
                className="overflow-hidden rounded-2xl bg-white/[0.07] text-start ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/[0.12]"
              >
                {pr.coverImageUrl && (
                  <img
                    src={pr.coverImageUrl}
                    alt={pr.coverImageAlt}
                    loading="lazy"
                    className="h-32 w-full object-cover"
                  />
                )}
                <div className="p-5">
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

