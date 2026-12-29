import { useMemo, useState } from 'react';
import { Building2, Clock3, List, Network, Printer, UserRound, UsersRound } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { StringKey } from '../lib/strings';
import type { OrgChartData, OrgChartPosition, OrgChartUnit, OrgPreviewSnapshot } from '../lib/types';

type ChartData = OrgChartData | OrgPreviewSnapshot;

function sortPositions(a: OrgChartPosition, b: OrgChartPosition): number {
  return a.sortOrder - b.sortOrder || a.titleEn.localeCompare(b.titleEn);
}

function sortUnits(a: OrgChartUnit, b: OrgChartUnit): number {
  return a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn);
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}

function Avatar({
  photoUrl,
  name,
  vacant = false,
  size = 'md',
}: {
  photoUrl?: string | null;
  name?: string;
  vacant?: boolean;
  size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'h-20 w-20' : 'h-14 w-14';
  if (vacant) {
    return (
      <span
        aria-hidden="true"
        className={`${box} flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-warning-300 bg-warning-50 text-warning-600`}
      >
        <UserRound size={size === 'lg' ? 28 : 20} />
      </span>
    );
  }
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        className={`${box} shrink-0 rounded-full border-2 border-primary-100 object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-display text-base font-bold text-primary-800`}
    >
      {initials(name ?? '')}
    </span>
  );
}

function VacantBadge() {
  const { t } = useLang();
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-warning-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-800">
      {t('structure.vacant')}
    </span>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-50 text-primary-700">{icon}</span>
      {title}
    </h2>
  );
}

function assignmentLabel(type: string, t: (key: StringKey) => string): string {
  if (type === 'acting') return t('structure.acting');
  if (type === 'interim') return t('structure.interim');
  return '';
}

function LeaderCard({ position }: { position: OrgChartPosition }) {
  const { t, pick, lang } = useLang();
  const title = pick(position.titleEn, position.titleDv);
  const holder = position.holder;

  if (!holder) {
    return (
      <article className="flex flex-col items-center rounded-2xl border-2 border-dashed border-warning-300 bg-warning-50/60 p-5 text-center">
        <Avatar vacant size="lg" />
        <span className="mt-3">
          <VacantBadge />
        </span>
        <h3 className="mt-2 font-display text-base font-bold leading-snug text-ink-900">{title}</h3>
        <p className="mt-1 text-xs text-warning-700">{t('structure.vacantNotice')}</p>
      </article>
    );
  }

  const name = pick(holder.nameEn, holder.nameDv);
  const acting = assignmentLabel(holder.assignmentType, t);
  return (
    <article className="flex flex-col items-center rounded-2xl border border-ink-100 bg-white p-5 text-center shadow-card">
      <Avatar photoUrl={holder.photoUrl} name={name} size="lg" />
      <h3
        className="mt-3 font-display text-[17px] font-bold leading-snug text-ink-900"
        dir={lang === 'dv' ? 'rtl' : 'auto'}
      >
        {name}
      </h3>
      <p className="mt-1 text-sm font-semibold text-primary-700">{title}</p>
      {acting && (
        <span className="mt-2 rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
          {acting}
        </span>
      )}
    </article>
  );
}

function PositionCard({ position, reportsToTitle }: { position: OrgChartPosition; reportsToTitle?: string }) {
  const { t, pick, lang } = useLang();
  const title = pick(position.titleEn, position.titleDv);
  const description = pick(position.descriptionEn, position.descriptionDv);
  const holder = position.holder;

  if (!holder) {
    return (
      <article className="rounded-2xl border-2 border-dashed border-warning-300 bg-warning-50/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar vacant />
          <div className="min-w-0">
            <VacantBadge />
            <p className="mt-1 font-display text-[15px] font-semibold leading-snug text-ink-900">{title}</p>
            <p className="mt-0.5 text-xs text-warning-700">{t('structure.vacantNotice')}</p>
          </div>
        </div>
        {description && <p className="mt-2 text-xs leading-relaxed text-ink-500">{description}</p>}
        {reportsToTitle && (
          <p className="mt-1 text-[11px] text-ink-400">
            {t('structure.reportsTo')}: {reportsToTitle}
          </p>
        )}
      </article>
    );
  }

  const name = pick(holder.nameEn, holder.nameDv);
  const acting = assignmentLabel(holder.assignmentType, t);
  return (
    <article className="rounded-2xl border border-ink-100 bg-white px-4 py-3 shadow-card">
      <div className="flex items-center gap-3">
        <Avatar photoUrl={holder.photoUrl} name={name} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[15px] font-semibold leading-snug text-ink-900" dir={lang === 'dv' ? 'rtl' : 'auto'}>
              {name}
            </p>
            {acting && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
                {acting}
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-primary-700">{title}</p>
        </div>
      </div>
      {description && <p className="mt-2 text-xs leading-relaxed text-ink-500">{description}</p>}
      {reportsToTitle && (
        <p className="mt-1 text-[11px] text-ink-400">
          {t('structure.reportsTo')}: {reportsToTitle}
        </p>
      )}
    </article>
  );
}

function PositionBranch({
  position,
  childrenByParent,
  reportsToTitle,
}: {
  position: OrgChartPosition;
  childrenByParent: Map<string, OrgChartPosition[]>;
  reportsToTitle?: string;
}) {
  const children = childrenByParent.get(position.id) ?? [];
  return (
    <li className="org-branch">
      <PositionCard position={position} reportsToTitle={reportsToTitle} />
      {children.length > 0 && (
        <ul className="ms-5 mt-3 space-y-3 border-s-2 border-primary-200 ps-5">
          {children.map((child) => (
            <PositionBranch
              key={child.id}
              position={child}
              childrenByParent={childrenByParent}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function UnitTree({
  unit,
  units,
  positions,
}: {
  unit: OrgChartUnit;
  units: OrgChartUnit[];
  positions: OrgChartPosition[];
}) {
  const { t, pick } = useLang();
  const own = useMemo(
    () => positions.filter((position) => position.unitId === unit.id).sort(sortPositions),
    [positions, unit.id]
  );
  const byId = useMemo(() => new Map(positions.map((position) => [position.id, position])), [positions]);
  const childrenByParent = useMemo(() => {
    const map = new Map<string, OrgChartPosition[]>();
    const ownIds = new Set(own.map((position) => position.id));
    for (const position of own) {
      if (position.reportsToPositionId && ownIds.has(position.reportsToPositionId)) {
        const list = map.get(position.reportsToPositionId) ?? [];
        list.push(position);
        map.set(position.reportsToPositionId, list);
      }
    }
    for (const list of map.values()) list.sort(sortPositions);
    return map;
  }, [own]);

  const ownIds = useMemo(() => new Set(own.map((position) => position.id)), [own]);
  const roots = own.filter((position) => !position.reportsToPositionId || !ownIds.has(position.reportsToPositionId));
  const childUnits = units.filter((child) => child.parentId === unit.id).sort(sortUnits);
  const description = pick(unit.descriptionEn, unit.descriptionDv);

  return (
    <div className="org-unit rounded-3xl border border-ink-100 bg-sand-50/70 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-700 text-white">
          <Building2 size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-snug text-ink-900">{pick(unit.nameEn, unit.nameDv)}</h3>
          {description && <p className="mt-1 text-sm leading-relaxed text-ink-500">{description}</p>}
        </div>
      </div>

      {own.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-ink-200 bg-white/60 px-4 py-3 text-sm text-ink-500">
          {t('structure.emptyUnit')}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {roots.map((position) => {
            const parent =
              position.reportsToPositionId && !ownIds.has(position.reportsToPositionId)
                ? byId.get(position.reportsToPositionId)
                : undefined;
            const reportsToTitle = parent ? pick(parent.titleEn, parent.titleDv) : undefined;
            return (
              <PositionBranch
                key={position.id}
                position={position}
                childrenByParent={childrenByParent}
                reportsToTitle={reportsToTitle}
              />
            );
          })}
        </ul>
      )}

      {childUnits.length > 0 && (
        <div className="mt-4 space-y-4 border-s-2 border-primary-100 ps-4">
          {childUnits.map((child) => (
            <UnitTree key={child.id} unit={child} units={units} positions={positions} />
          ))}
        </div>
      )}
    </div>
  );
}

function ListRow({
  position,
  parentTitle,
}: {
  position: OrgChartPosition;
  parentTitle?: string;
}) {
  const { t, pick, lang } = useLang();
  const holder = position.holder;
  const title = pick(position.titleEn, position.titleDv);
  const name = holder ? pick(holder.nameEn, holder.nameDv) : '';
  const acting = holder ? assignmentLabel(holder.assignmentType, t) : '';

  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3.5">
      <Avatar photoUrl={holder?.photoUrl} name={name} vacant={!holder} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[15px] font-semibold leading-snug text-ink-900" dir={lang === 'dv' ? 'rtl' : 'auto'}>
          {holder ? name : title}
        </p>
        <p className="text-sm font-medium text-primary-700">{holder ? title : ''}</p>
        {parentTitle && (
          <p className="mt-0.5 text-[11px] text-ink-400">
            {t('structure.reportsTo')}: {parentTitle}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {!holder && <VacantBadge />}
        {acting && (
          <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
            {acting}
          </span>
        )}
      </div>
    </li>
  );
}

export function OrganisationChart({ data }: { data: ChartData }) {
  const { t, pick, lang } = useLang();
  const [view, setView] = useState<'chart' | 'list'>('chart');

  const units = useMemo(() => [...data.units].sort(sortUnits), [data.units]);
  const positions = useMemo(() => [...data.positions].sort(sortPositions), [data.positions]);
  const unitById = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);
  const positionById = useMemo(() => new Map(positions.map((position) => [position.id, position])), [positions]);
  const unitOrder = useMemo(() => new Map(units.map((unit, index) => [unit.id, index])), [units]);

  const leadership = useMemo(
    () =>
      positions
        .filter((position) => position.isLeadership || position.category === 'leadership')
        .sort(
          (a, b) =>
            (unitOrder.get(a.unitId) ?? 0) - (unitOrder.get(b.unitId) ?? 0) || sortPositions(a, b)
        ),
    [positions, unitOrder]
  );
  const topUnits = units.filter((unit) => !unit.parentId || !unitById.has(unit.parentId));

  const live = 'publishedAt' in data ? data : null;
  const dateValue = live?.publishedAt ?? data.generatedAt;
  const isEmpty = units.length === 0 && positions.length === 0;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="inline-flex rounded-full bg-ink-100 p-1" role="group" aria-label="View">
          <button
            type="button"
            onClick={() => setView('chart')}
            aria-pressed={view === 'chart'}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              view === 'chart' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <Network size={15} />
            {t('structure.chart')}
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              view === 'list' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <List size={15} />
            {t('structure.list')}
          </button>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-50"
        >
          <Printer size={15} />
          {t('structure.print')}
        </button>
        {dateValue && (
          <p className="ms-auto inline-flex items-center gap-1.5 text-xs text-ink-500">
            <Clock3 size={13} />
            {t('structure.lastUpdated')}: {formatDate(dateValue, lang)}
          </p>
        )}
      </div>

      {isEmpty ? (
        <div className="mt-6 rounded-2xl border border-ink-100 bg-white px-5 py-10 text-center text-sm text-ink-500 shadow-card">
          {t('structure.empty')}
        </div>
      ) : view === 'chart' ? (
        <div className="mt-6 space-y-8">
          {leadership.length > 0 && (
            <section aria-label={t('structure.leadership')}>
              <SectionTitle icon={<UsersRound size={16} />} title={t('structure.leadership')} />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {leadership.map((position) => (
                  <LeaderCard key={position.id} position={position} />
                ))}
              </div>
            </section>
          )}

          <section aria-label={t('structure.departments')}>
            <SectionTitle icon={<Building2 size={16} />} title={t('structure.departments')} />
            <div className={topUnits.length > 1 ? 'mt-4 grid items-start gap-6 lg:grid-cols-2' : 'mt-4 space-y-6'}>
              {topUnits.map((unit) => (
                <UnitTree key={unit.id} unit={unit} units={units} positions={positions} />
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {units.map((unit) => {
            const own = positions.filter((position) => position.unitId === unit.id);
            if (own.length === 0) return null;
            const description = pick(unit.descriptionEn, unit.descriptionDv);
            return (
              <section
                key={unit.id}
                className="org-unit overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card"
              >
                <header className="flex items-start gap-3 border-b border-ink-100 bg-sand-50/70 px-5 py-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-700 text-white">
                    <Building2 size={16} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold leading-snug text-ink-900">
                      {pick(unit.nameEn, unit.nameDv)}
                    </h3>
                    {description && <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{description}</p>}
                  </div>
                </header>
                <ul className="divide-y divide-ink-100">
                  {own.map((position) => {
                    const parent = position.reportsToPositionId
                      ? positionById.get(position.reportsToPositionId)
                      : undefined;
                    return (
                      <ListRow
                        key={position.id}
                        position={position}
                        parentTitle={parent ? pick(parent.titleEn, parent.titleDv) : undefined}
                      />
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
