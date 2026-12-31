import { useMemo, useState } from 'react';
import { MapPin, Building2, CalendarClock, ChevronDown, Wallet } from 'lucide-react';
import {
  formatDate,
  formatMoney,
  SECTOR_EMOJI,
  PROJECT_STATUS_STYLE,
  PROJECT_BAR_COLOR,
  MILESTONE_DOT,
} from '../lib/format';
import type { Milestone, Project } from '../lib/types';
import { useLang } from '../lib/i18n';
import type { StringKey } from '../lib/strings';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

type StatusFilter = 'all' | 'on_track' | 'delayed' | 'at_risk' | 'completed';

const FILTERS: { key: StatusFilter; labelKey: StringKey }[] = [
  { key: 'all', labelKey: 'projects.filter.all' },
  { key: 'on_track', labelKey: 'projects.filter.on_track' },
  { key: 'delayed', labelKey: 'projects.filter.delayed' },
  { key: 'at_risk', labelKey: 'projects.filter.at_risk' },
  { key: 'completed', labelKey: 'projects.filter.completed' },
];

export function ProjectsPage({
  projects,
  milestones,
}: {
  projects: Project[];
  milestones: Milestone[];
}) {
  const { t, pick, lang } = useLang();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return projects
      .filter((p) => filter === 'all' || p.status === filter)
      .sort((a, b) => {
        const rank = { at_risk: 0, delayed: 1, on_track: 2, completed: 3 } as const;
        return rank[a.status] - rank[b.status] || b.progress - a.progress;
      });
  }, [projects, filter]);

  if (projects.length === 0) {
    return <ErrorState message={t('projects.empty')} />;
  }

  const totalAwarded = projects.reduce((sum, p) => sum + Number(p.awardAmount), 0);
  const avgProgress = Math.round(
    projects.reduce((sum, p) => sum + p.progress, 0) / projects.length
  );

  const stats = [
    { label: t('projects.stat.registered'), value: String(projects.length) },
    { label: t('projects.stat.value'), value: formatMoney(totalAwarded) },
    { label: t('projects.stat.avg'), value: `${avgProgress}%` },
  ];

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="projects" title={t('projects.title')} subtitle={t('projects.subtitle')}>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"
            >
              <p className="font-display text-2xl font-bold text-white">{s.value}</p>
              <p className="mt-0.5 text-xs text-primary-200">{s.label}</p>
            </div>
          ))}
        </div>
      </PageHero>

      <div className="mt-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
              filter === f.key
                ? 'bg-primary-700 text-white shadow-card'
                : 'bg-white text-ink-600 ring-1 ring-ink-100 hover:text-primary-700'
            }`}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {filtered.map((p) => {
          const ms = milestones
            .filter((m) => m.projectId === p.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          const open = expanded === p.id;

          return (
            <article
              key={p.id}
              className={`rounded-2xl border bg-white shadow-card transition-all ${
                open ? 'border-primary-200 shadow-card-hover' : 'border-ink-100'
              }`}
            >
              <button
                onClick={() => setExpanded(open ? null : p.id)}
                aria-expanded={open}
                className="w-full p-5 text-start sm:p-6"
              >
                {p.coverImageUrl && (
                  <img
                    src={p.coverImageUrl}
                    alt={p.coverImageAlt}
                    loading="lazy"
                    className="mb-5 h-44 w-full rounded-xl object-cover sm:h-56"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  <span className="rounded-lg bg-ink-50 px-2 py-0.5 text-ink-600">
                    {SECTOR_EMOJI[p.sector]} {t(`sector.${p.sector}`)}
                  </span>
                  <span className="text-ink-500">{p.reference}</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal ${PROJECT_STATUS_STYLE[p.status]}`}
                  >
                    {t(`projectStatus.${p.status}`)}
                  </span>
                </div>
                <h2 className="mt-3 font-display text-lg font-bold leading-snug text-ink-900">
                  {pick(p.titleEn, p.titleDv)}
                </h2>
                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className={`h-full rounded-full transition-all ${PROJECT_BAR_COLOR[p.status]}`}
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                  <span className="font-display text-lg font-bold text-ink-900 sm:w-16 sm:text-end">
                    {p.progress}%
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-ink-300" />
                    {pick(p.districtEn, p.districtDv)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 size={14} className="text-ink-300" />
                    {pick(p.contractorEn, p.contractorDv)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock size={14} className="text-ink-300" />
                    {t('projects.due', { date: formatDate(p.dueDate, lang) })}
                  </span>
                  <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 font-semibold text-primary-800">
                    <Wallet size={13} />
                    {formatMoney(Number(p.awardAmount))}
                  </span>
                  <ChevronDown
                    size={17}
                    className={`text-ink-300 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              {open && (
                <div className="rounded-b-2xl border-t border-ink-100 bg-sand-50 px-5 py-6 sm:px-6">
                  <p className="max-w-3xl text-sm leading-relaxed text-ink-600">
                    {pick(p.descriptionEn, p.descriptionDv)}
                  </p>
                  <p className="mt-4 text-xs font-medium uppercase tracking-wide text-ink-400">
                    {t('projects.awarded', {
                      date: formatDate(p.awardDate, lang),
                      contractor: pick(p.contractorEn, p.contractorDv),
                    })}
                  </p>
                  {ms.length > 0 && (
                    <ol className="mt-6">
                      {ms.map((m, i) => (
                        <li key={m.id} className="relative flex gap-4 pb-6 last:pb-0">
                          {i < ms.length - 1 && (
                            <span className="absolute start-[7px] top-4 h-full w-px bg-ink-200" />
                          )}
                          <span
                            className={`relative mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-white ${MILESTONE_DOT[m.status]}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-ink-900">
                                  {pick(m.titleEn, m.titleDv)}
                                </p>
                                <p className="text-xs text-ink-400">
                                  {t(`milestoneStatus.${m.status}`)}
                                </p>
                              </div>
                              <p className="text-xs text-ink-400">
                                {formatDate(m.dueDate, lang)}
                              </p>
                            </div>
                            {m.images.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {m.images.map((image) => (
                                  <a
                                    key={image.id}
                                    href={image.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group/image block overflow-hidden rounded-xl border border-ink-100 bg-white shadow-sm"
                                    title={pick(image.captionEn, image.captionDv) || image.title}
                                  >
                                    <img
                                      src={image.url}
                                      alt={image.altText}
                                      loading="lazy"
                                      className="h-16 w-24 object-cover transition-transform duration-200 group-hover/image:scale-105"
                                    />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-white py-16 text-center text-ink-500">
            {t('projects.empty')}
          </div>
        )}
      </div>
    </div>
  );
}

