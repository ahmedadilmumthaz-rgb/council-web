import { useMemo, useState, type ReactNode } from 'react';
import { Building2, ChevronDown, Clock3, List, Network, Printer, UserRound, UsersRound } from 'lucide-react';
import { formatDate } from '../lib/format';
import { useLang } from '../lib/i18n';
import type { StringKey } from '../lib/strings';
import type {
  OrgChartData,
  OrgChartGroup,
  OrgChartHolder,
  OrgChartPosition,
  OrgChartStats,
  OrgChartUnit,
  OrgPreviewSnapshot,
} from '../lib/types';

type ChartData = OrgChartData | OrgPreviewSnapshot;

const UNIT_KIND_STYLE: Record<string, { card: string; badge: string; icon: string; iconBg: string }> = {
  root: {
    card: 'border-rose-200 bg-rose-50/80',
    badge: 'bg-rose-100 text-rose-800',
    icon: 'text-rose-800',
    iconBg: 'bg-rose-200/70',
  },
  governance: {
    card: 'border-sky-200 bg-sky-50/70',
    badge: 'bg-sky-100 text-sky-800',
    icon: 'text-sky-800',
    iconBg: 'bg-sky-100',
  },
  committee: {
    card: 'border-violet-200 bg-violet-50/70',
    badge: 'bg-violet-100 text-violet-800',
    icon: 'text-violet-800',
    iconBg: 'bg-violet-100',
  },
  secretariat: {
    card: 'border-indigo-200 bg-indigo-50/70',
    badge: 'bg-indigo-100 text-indigo-800',
    icon: 'text-indigo-800',
    iconBg: 'bg-indigo-100',
  },
  corporate: {
    card: 'border-amber-300 bg-amber-50/80',
    badge: 'bg-amber-100 text-amber-900',
    icon: 'text-amber-900',
    iconBg: 'bg-amber-200/70',
  },
  section: {
    card: 'border-emerald-200 bg-emerald-50/80',
    badge: 'bg-emerald-100 text-emerald-900',
    icon: 'text-emerald-900',
    iconBg: 'bg-emerald-100',
  },
  unit: {
    card: 'border-yellow-200 bg-yellow-50/70',
    badge: 'bg-yellow-100 text-yellow-900',
    icon: 'text-yellow-900',
    iconBg: 'bg-yellow-100',
  },
  default: {
    card: 'border-ink-100 bg-sand-50/70',
    badge: 'bg-ink-100 text-ink-700',
    icon: 'text-primary-700',
    iconBg: 'bg-primary-50',
  },
};

const UNIT_KIND_KEY: Record<string, StringKey> = {
  root: 'structure.rootOrganisation',
  governance: 'structure.governanceBranch',
  committee: 'structure.committeeBranch',
  secretariat: 'structure.administrativeLeadership',
  corporate: 'structure.corporateUnit',
  section: 'structure.section',
  unit: 'structure.subordinateUnit',
  department: 'structure.unit',
  office: 'structure.unit',
  other: 'structure.unit',
};

function unitStyle(kind: string) {
  return UNIT_KIND_STYLE[kind] ?? UNIT_KIND_STYLE.default;
}

function sortUnits(a: OrgChartUnit, b: OrgChartUnit): number {
  return a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn);
}

function sortGroups(a: OrgChartGroup, b: OrgChartGroup): number {
  return a.sortOrder - b.sortOrder || a.titleEn.localeCompare(b.titleEn);
}

function sortPositions(a: OrgChartPosition, b: OrgChartPosition): number {
  return (a.postNumber ?? 0) - (b.postNumber ?? 0) || a.sortOrder - b.sortOrder || a.titleEn.localeCompare(b.titleEn);
}

function sortSlots(a: OrgChartPosition, b: OrgChartPosition): number {
  return sortPositions(a, b) || (a.code ?? '').localeCompare(b.code ?? '');
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}

function employmentLabel(type: string, t: (key: StringKey) => string): string {
  const key = `structure.employment.${type}` as StringKey;
  const value = t(key);
  return value === key ? type : value;
}

function assignmentLabel(type: string, t: (key: StringKey) => string): string {
  if (type === 'acting') return t('structure.acting');
  if (type === 'interim') return t('structure.interim');
  if (type === 'elected') return t('structure.elected');
  if (type === 'appointed') return t('structure.appointed');
  return '';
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
  size?: 'sm' | 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'h-16 w-16' : size === 'sm' ? 'h-10 w-10' : 'h-12 w-12';
  if (vacant) {
    return (
      <span
        aria-hidden="true"
        className={`${box} flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-warning-300 bg-warning-50 text-warning-600`}
      >
        <UserRound size={size === 'lg' ? 26 : size === 'sm' ? 16 : 20} />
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
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-display text-sm font-bold text-primary-800`}
    >
      {initials(name ?? '')}
    </span>
  );
}

function VacantBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-warning-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-800 ring-1 ring-warning-200">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warning-500" />
      {label}
    </span>
  );
}

function StatChip({ label, value, tone = 'default' }: { label: string; value: string | number; tone?: 'default' | 'success' | 'warning' }) {
  const style =
    tone === 'warning'
      ? 'border-warning-200 bg-warning-50 text-warning-900'
      : tone === 'success'
        ? 'border-success-200 bg-success-50 text-success-900'
        : 'border-white/70 bg-white/80 text-ink-800';
  return (
    <div className={`rounded-2xl border px-3.5 py-2.5 shadow-sm ${style}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{label}</p>
      <p className="mt-0.5 font-display text-xl font-extrabold leading-none">{value}</p>
    </div>
  );
}

function PostSlotCard({ slot, group }: { slot: OrgChartPosition; group: OrgChartGroup }) {
  const { t, pick, lang } = useLang();
  const holder: OrgChartHolder | null = slot.holder;
  const postLabel = slot.code || `${t('structure.post')} ${String(slot.postNumber ?? 1).padStart(2, '0')}`;
  const grade = slot.grade || group.gradeRange;
  const employment = slot.employmentType || group.employmentType;
  const effectiveFrom = slot.effectiveFrom;
  const effectiveTo = slot.effectiveTo;

  const meta = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-500">
      <span className="rounded bg-ink-50 px-1.5 py-0.5 font-medium text-ink-600" dir="ltr">
        {postLabel}
      </span>
      {grade && (
        <span>
          {t('structure.grade')}: <span className="font-medium text-ink-700">{grade}</span>
        </span>
      )}
      {employment && (
        <span>
          {t('structure.employmentType')}: {employmentLabel(employment, t)}
        </span>
      )}
      {(effectiveFrom || effectiveTo) && (
        <span className="inline-flex items-center gap-1">
          <Clock3 size={11} />
          {effectiveFrom ? formatDate(effectiveFrom, lang) : '—'} → {effectiveTo ? formatDate(effectiveTo, lang) : '…'}
        </span>
      )}
    </div>
  );

  if (!holder) {
    return (
      <article className="rounded-2xl border-2 border-dashed border-warning-300 bg-warning-50/60 p-3.5">
        <div className="flex items-start gap-3">
          <Avatar vacant />
          <div className="min-w-0 flex-1">
            <VacantBadge label={t('structure.vacant')} />
            <p className="mt-1 font-display text-[15px] font-semibold leading-snug text-ink-900">{pick(group.titleEn, group.titleDv)}</p>
            <p className="mt-0.5 text-xs text-warning-800">{t('structure.vacantNotice')}</p>
          </div>
        </div>
        <div className="mt-2.5">{meta}</div>
      </article>
    );
  }

  const name = pick(holder.nameEn, holder.nameDv);
  const badge = assignmentLabel(holder.assignmentType, t);
  return (
    <article className="rounded-2xl border border-ink-100 bg-white p-3.5 shadow-card">
      <div className="flex items-start gap-3">
        <Avatar photoUrl={holder.photoUrl} name={name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[15px] font-semibold leading-snug text-ink-900" dir={lang === 'dv' ? 'rtl' : 'auto'}>
              {name}
            </p>
            {badge && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
                {badge}
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-primary-700">{pick(group.titleEn, group.titleDv)}</p>
        </div>
      </div>
      <div className="mt-2.5">{meta}</div>
    </article>
  );
}

function GroupCard({
  group,
  slots,
  open,
  onToggle,
  reportsToTitle,
}: {
  group: OrgChartGroup;
  slots: OrgChartPosition[];
  open: boolean;
  onToggle: () => void;
  reportsToTitle?: string;
}) {
  const { t, pick } = useLang();
  const title = pick(group.titleEn, group.titleDv);
  const governance = group.category === 'governance';
  const toggleLabel = open
    ? governance
      ? t('structure.hideMembers')
      : t('structure.hidePosts')
    : governance
      ? t('structure.showMembers')
      : t('structure.viewPosts');

  return (
    <article className="rounded-2xl border border-ink-100 bg-white shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-[16px] font-bold leading-snug text-ink-900">{title}</h4>
            {group.isLeadership && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
                {t('structure.leadership')}
              </span>
            )}
            {!group.countsInEstablishment && (
              <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">
                {t('structure.leadershipRoles')}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
            <span className="font-semibold text-ink-700">
              {group.approvedQuantity} {group.approvedQuantity === 1 ? t('structure.post') : t('structure.posts')}
            </span>
            {group.gradeRange && (
              <span>
                {t('structure.grade')}: {group.gradeRange}
              </span>
            )}
            {group.employmentType && <span>{employmentLabel(group.employmentType, t)}</span>}
            <span className="inline-flex items-center gap-1 text-success-800">
              {t('structure.occupied')}: {group.occupiedQuantity}
            </span>
            {group.vacantQuantity > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-warning-800">
                {t('structure.vacant')}: {group.vacantQuantity}
              </span>
            )}
          </div>
          {reportsToTitle && (
            <p className="mt-1 text-[11px] text-ink-400">
              {t('structure.reportsTo')}: {reportsToTitle}
            </p>
          )}
          {(group.descriptionEn || group.descriptionDv) && (
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{pick(group.descriptionEn, group.descriptionDv)}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 print:hidden"
        >
          <UsersRound size={14} />
          {toggleLabel}
          <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="border-t border-ink-100 bg-sand-50/60 p-4">
          {slots.length === 0 ? (
            <p className="text-sm text-ink-500">{t('structure.noPosts')}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {slots.map((slot) => (
                <PostSlotCard key={slot.id} slot={slot} group={group} />
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function GroupTree({
  groups,
  slotsByGroup,
  allGroups,
  groupOverrides,
  toggleGroup,
}: {
  groups: OrgChartGroup[];
  slotsByGroup: Map<string, OrgChartPosition[]>;
  allGroups: Map<string, OrgChartGroup>;
  groupOverrides: Record<string, boolean>;
  toggleGroup: (id: string) => void;
}) {
  const { pick, t } = useLang();
  const { roots, childrenByParent } = useMemo(() => {
    const ownIds = new Set(groups.map((group) => group.id));
    const children = new Map<string, OrgChartGroup[]>();
    const top: OrgChartGroup[] = [];
    for (const group of [...groups].sort(sortGroups)) {
      if (group.reportsToGroupId && ownIds.has(group.reportsToGroupId)) {
        const list = children.get(group.reportsToGroupId) ?? [];
        list.push(group);
        children.set(group.reportsToGroupId, list);
      } else {
        top.push(group);
      }
    }
    for (const list of children.values()) list.sort(sortGroups);
    return { roots: top, childrenByParent: children };
  }, [groups]);

  const renderGroup = (group: OrgChartGroup, depth: number): ReactNode => {
    const children = childrenByParent.get(group.id) ?? [];
    const parent = group.reportsToGroupId ? allGroups.get(group.reportsToGroupId) : undefined;
    const reportsToTitle = parent ? pick(parent.titleEn, parent.titleDv) : undefined;
    const open = groupOverrides[group.id] ?? false;
    return (
      <li key={group.id} className={depth > 0 ? 'border-s-2 border-primary-100 ps-4' : ''}>
        <GroupCard
          group={group}
          slots={slotsByGroup.get(group.id) ?? []}
          open={open}
          onToggle={() => toggleGroup(group.id)}
          reportsToTitle={reportsToTitle}
        />
        {children.length > 0 && (
          <ul className="mt-3 space-y-3" aria-label={`${t('structure.groups')} under ${pick(group.titleEn, group.titleDv)}`}>
            {children.map((child) => renderGroup(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return <ul className="space-y-3">{roots.map((group) => renderGroup(group, 0))}</ul>;
}

function unitSubtreeStats(
  unitId: string,
  groupsByUnit: Map<string, OrgChartGroup[]>,
  childUnitsByParent: Map<string, OrgChartUnit[]>
): { approved: number; occupied: number; vacant: number; leadership: number; leadershipOccupied: number; leadershipVacant: number; unitCount: number } {
  let approved = 0;
  let occupied = 0;
  let vacant = 0;
  let leadership = 0;
  let leadershipOccupied = 0;
  let leadershipVacant = 0;
  let unitCount = 1;

  const visit = (id: string) => {
    for (const group of groupsByUnit.get(id) ?? []) {
      if (group.countsInEstablishment) {
        approved += group.approvedQuantity;
        occupied += group.occupiedQuantity;
        vacant += group.vacantQuantity;
      } else {
        leadership += group.approvedQuantity;
        leadershipOccupied += group.occupiedQuantity;
        leadershipVacant += group.vacantQuantity;
      }
    }
    for (const child of childUnitsByParent.get(id) ?? []) {
      unitCount += 1;
      visit(child.id);
    }
  };
  visit(unitId);
  return { approved, occupied, vacant, leadership, leadershipOccupied, leadershipVacant, unitCount };
}

function UnitNode({
  unit,
  depth,
  units,
  groups,
  positions,
  slotsByGroup,
  groupById,
  childUnitsByParent,
  groupsByUnit,
  unitOverrides,
  groupOverrides,
  toggleUnit,
  toggleGroup,
}: {
  unit: OrgChartUnit;
  depth: number;
  units: OrgChartUnit[];
  groups: OrgChartGroup[];
  positions: OrgChartPosition[];
  slotsByGroup: Map<string, OrgChartPosition[]>;
  groupById: Map<string, OrgChartGroup>;
  childUnitsByParent: Map<string, OrgChartUnit[]>;
  groupsByUnit: Map<string, OrgChartGroup[]>;
  unitOverrides: Record<string, boolean>;
  groupOverrides: Record<string, boolean>;
  toggleUnit: (id: string) => void;
  toggleGroup: (id: string) => void;
}) {
  const { t, pick } = useLang();
  const ownGroups = useMemo(
    () => [...(groupsByUnit.get(unit.id) ?? [])].sort(sortGroups),
    [groupsByUnit, unit.id]
  );
  const childUnits = useMemo(
    () => [...(childUnitsByParent.get(unit.id) ?? [])].sort(sortUnits),
    [childUnitsByParent, unit.id]
  );
  const subtree = useMemo(
    () => unitSubtreeStats(unit.id, groupsByUnit, childUnitsByParent),
    [unit.id, groupsByUnit, childUnitsByParent]
  );
  const style = unitStyle(unit.kind);
  const kindKey = UNIT_KIND_KEY[unit.kind] ?? 'structure.unit';
  const defaultOpen = depth === 0 || unit.kind === 'secretariat' || unit.kind === 'section';
  const open = unitOverrides[unit.id] ?? defaultOpen;
  const description = pick(unit.descriptionEn, unit.descriptionDv);
  const leadershipGroup = ownGroups.find((group) => !group.countsInEstablishment && group.isLeadership);
  const leadershipSlots = leadershipGroup ? slotsByGroup.get(leadershipGroup.id) ?? [] : [];
  const leadershipHolder = leadershipSlots[0]?.holder ?? null;

  return (
    <li className="relative">
      <article className={`org-unit rounded-3xl border p-4 shadow-card sm:p-5 ${style.card}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${style.iconBg} ${style.icon}`}>
              {unit.kind === 'root' ? <Building2 size={21} /> : <Network size={19} />}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`font-display font-bold leading-snug text-ink-900 ${unit.kind === 'root' ? 'text-xl sm:text-2xl' : 'text-lg'}`}>
                  {pick(unit.nameEn, unit.nameDv)}
                </h3>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}>
                  {t(kindKey)}
                </span>
              </div>
              {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-600">{description}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-ink-600">
                <span>
                  {subtree.approved} {t('structure.approvedPosts')}
                </span>
                {subtree.leadership > 0 && (
                  <span>
                    {subtree.leadership} {t('structure.leadershipRoles')}
                  </span>
                )}
                {childUnits.length > 0 && (
                  <span>
                    {subtree.unitCount} {t('structure.unit').toLowerCase()}
                    {subtree.unitCount === 1 ? '' : 's'}
                  </span>
                )}
                {subtree.vacant > 0 && (
                  <span className="font-semibold text-warning-800">
                    {subtree.vacant} {t('structure.vacant')}
                  </span>
                )}
              </div>
              {leadershipGroup && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-ink-600">{pick(leadershipGroup.titleEn, leadershipGroup.titleDv)}:</span>
                  {leadershipHolder ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 font-semibold text-ink-800 ring-1 ring-ink-100">
                      <Avatar photoUrl={leadershipHolder.photoUrl} name={pick(leadershipHolder.nameEn, leadershipHolder.nameDv)} size="sm" />
                      <span dir="auto">{pick(leadershipHolder.nameEn, leadershipHolder.nameDv)}</span>
                    </span>
                  ) : (
                    <VacantBadge label={t('structure.vacant')} />
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleUnit(unit.id)}
            aria-expanded={open}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 print:hidden"
          >
            {open ? t('structure.collapse') : t('structure.expand')}
            <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {open && (
          <div className="mt-4 space-y-4">
            {unit.kind === 'root' && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <StatChip label={t('structure.approvedPosts')} value={subtree.approved} />
                <StatChip label={t('structure.occupied')} value={subtree.occupied} tone="success" />
                <StatChip label={t('structure.vacantPosts')} value={subtree.vacant} tone={subtree.vacant > 0 ? 'warning' : 'default'} />
                <StatChip
                  label={t('structure.vacancyRate')}
                  value={`${subtree.approved > 0 ? Math.round((subtree.vacant / subtree.approved) * 1000) / 10 : 0}%`}
                />
              </div>
            )}

            {ownGroups.length > 0 && (
              <div>
                {depth === 0 && (
                  <h4 className="mb-2 flex items-center gap-2 font-display text-sm font-bold text-ink-800">
                    <UsersRound size={15} />
                    {t('structure.groups')}
                  </h4>
                )}
                <GroupTree
                  groups={ownGroups}
                  slotsByGroup={slotsByGroup}
                  allGroups={groupById}
                  groupOverrides={groupOverrides}
                  toggleGroup={toggleGroup}
                />
              </div>
            )}

            {childUnits.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-2 font-display text-sm font-bold text-ink-700">
                  <Building2 size={15} />
                  {t('structure.subUnits')}
                </h4>
                <ul className="space-y-3 border-s-2 border-ink-200/70 ps-4 sm:ps-5">
                  {childUnits.map((child) => (
                    <UnitNode
                      key={child.id}
                      unit={child}
                      depth={depth + 1}
                      units={units}
                      groups={groups}
                      positions={positions}
                      slotsByGroup={slotsByGroup}
                      groupById={groupById}
                      childUnitsByParent={childUnitsByParent}
                      groupsByUnit={groupsByUnit}
                      unitOverrides={unitOverrides}
                      groupOverrides={groupOverrides}
                      toggleUnit={toggleUnit}
                      toggleGroup={toggleGroup}
                    />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </article>
    </li>
  );
}

function DirectoryView({
  units,
  groups,
  positions,
}: {
  units: OrgChartUnit[];
  groups: OrgChartGroup[];
  positions: OrgChartPosition[];
}) {
  const { t, pick, lang } = useLang();
  const groupById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const slotsByGroup = useMemo(() => {
    const map = new Map<string, OrgChartPosition[]>();
    for (const position of positions) {
      if (!position.groupId) continue;
      const list = map.get(position.groupId) ?? [];
      list.push(position);
      map.set(position.groupId, list);
    }
    for (const list of map.values()) list.sort(sortSlots);
    return map;
  }, [positions]);

  return (
    <div className="space-y-5">
      {[...units].sort(sortUnits).map((unit) => {
        const ownGroups = groups.filter((group) => group.unitId === unit.id).sort(sortGroups);
        if (ownGroups.length === 0) return null;
        const style = unitStyle(unit.kind);
        const kindKey = UNIT_KIND_KEY[unit.kind] ?? 'structure.unit';
        const approved = ownGroups.filter((group) => group.countsInEstablishment).reduce((sum, group) => sum + group.approvedQuantity, 0);
        const vacant = ownGroups.filter((group) => group.countsInEstablishment).reduce((sum, group) => sum + group.vacantQuantity, 0);
        return (
          <section key={unit.id} className={`overflow-hidden rounded-3xl border shadow-card ${style.card}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100/80 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${style.iconBg} ${style.icon}`}>
                  {unit.kind === 'root' ? <Building2 size={18} /> : <Network size={16} />}
                </span>
                <div>
                  <h3 className="font-display text-base font-bold leading-snug text-ink-900">{pick(unit.nameEn, unit.nameDv)}</h3>
                  <p className="text-xs text-ink-500">
                    {t(kindKey)} · {approved} {t('structure.approvedPosts')}
                    {vacant > 0 ? ` · ${vacant} ${t('structure.vacant')}` : ''}
                  </p>
                </div>
              </div>
            </header>
            <div className="space-y-4 bg-white/70 p-4 sm:p-5">
              {ownGroups.map((group) => {
                const slots = slotsByGroup.get(group.id) ?? [];
                const parent = group.reportsToGroupId ? groupById.get(group.reportsToGroupId) : undefined;
                return (
                  <div key={group.id} className="overflow-hidden rounded-2xl border border-ink-100 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-3">
                      <div>
                        <p className="font-display text-sm font-bold text-ink-900">{pick(group.titleEn, group.titleDv)}</p>
                        <p className="mt-0.5 text-[11px] text-ink-500">
                          {group.approvedQuantity} {t('structure.posts')}
                          {group.gradeRange ? ` · ${t('structure.grade')}: ${group.gradeRange}` : ''}
                          {group.employmentType ? ` · ${employmentLabel(group.employmentType, t)}` : ''}
                          {parent ? ` · ${t('structure.reportsTo')}: ${pick(parent.titleEn, parent.titleDv)}` : ''}
                        </p>
                      </div>
                      {group.vacantQuantity > 0 && <VacantBadge label={`${group.vacantQuantity} ${t('structure.vacant')}`} />}
                    </div>
                    <ul className="divide-y divide-ink-100">
                      {slots.map((slot) => {
                        const holder = slot.holder;
                        const name = holder ? pick(holder.nameEn, holder.nameDv) : '';
                        const badge = holder ? assignmentLabel(holder.assignmentType, t) : '';
                        const postLabel = slot.code || `${t('structure.post')} ${String(slot.postNumber ?? 1).padStart(2, '0')}`;
                        return (
                          <li key={slot.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                            <Avatar photoUrl={holder?.photoUrl} name={name} vacant={!holder} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-semibold text-ink-900" dir={holder && lang === 'dv' ? 'rtl' : 'auto'}>
                                {holder ? name : pick(group.titleEn, group.titleDv)}
                              </p>
                              <p className="text-xs text-ink-500">
                                <span dir="ltr">{postLabel}</span>
                                {holder ? ` ${pick(group.titleEn, group.titleDv)}` : ` · ${t('structure.vacantNotice')}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {slot.grade && <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[10px] font-semibold text-ink-600">{slot.grade}</span>}
                              {slot.employmentType && (
                                <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[10px] font-semibold text-ink-600">
                                  {employmentLabel(slot.employmentType, t)}
                                </span>
                              )}
                              {badge && (
                                <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
                                  {badge}
                                </span>
                              )}
                              {!holder && <VacantBadge label={t('structure.vacant')} />}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function OrganisationChart({ data }: { data: ChartData }) {
  const { t, lang } = useLang();
  const [view, setView] = useState<'chart' | 'directory'>('chart');
  const [unitOverrides, setUnitOverrides] = useState<Record<string, boolean>>({});
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});

  const units = useMemo(() => [...data.units].sort(sortUnits), [data.units]);
  const groups = useMemo(() => data.groups ?? [], [data.groups]);
  const positions = useMemo(() => [...data.positions].sort(sortSlots), [data.positions]);
  const unitById = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);
  const groupById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const slotsByGroup = useMemo(() => {
    const map = new Map<string, OrgChartPosition[]>();
    for (const position of positions) {
      if (!position.groupId) continue;
      const list = map.get(position.groupId) ?? [];
      list.push(position);
      map.set(position.groupId, list);
    }
    for (const list of map.values()) list.sort(sortSlots);
    return map;
  }, [positions]);
  const groupsByUnit = useMemo(() => {
    const map = new Map<string, OrgChartGroup[]>();
    for (const group of groups) {
      const list = map.get(group.unitId) ?? [];
      list.push(group);
      map.set(group.unitId, list);
    }
    return map;
  }, [groups]);
  const childUnitsByParent = useMemo(() => {
    const map = new Map<string, OrgChartUnit[]>();
    for (const unit of units) {
      if (!unit.parentId || !unitById.has(unit.parentId)) continue;
      const list = map.get(unit.parentId) ?? [];
      list.push(unit);
      map.set(unit.parentId, list);
    }
    for (const list of map.values()) list.sort(sortUnits);
    return map;
  }, [units, unitById]);
  const roots = useMemo(
    () => units.filter((unit) => !unit.parentId || !unitById.has(unit.parentId)),
    [units, unitById]
  );

  const stats: OrgChartStats = data.stats;
  const live = 'publishedAt' in data ? data : null;
  const dateValue = live?.publishedAt ?? data.generatedAt;
  const isEmpty = units.length === 0 && positions.length === 0;
  const approvedPosts = stats.approvedPosts ?? stats.positions;
  const occupiedPosts = stats.occupiedPosts ?? stats.filled;
  const vacantPosts = stats.vacantPosts ?? stats.vacant;
  const governancePosts = useMemo(() => {
    let governance = 0;
    for (const group of groups) {
      if (group.category !== 'governance' || !group.countsInEstablishment) continue;
      governance += slotsByGroup.get(group.id)?.length ?? group.approvedQuantity;
    }
    return governance;
  }, [groups, slotsByGroup]);

  const toggleUnit = (id: string) => {
    const unit = unitById.get(id);
    const depth = unit?.parentId && unitById.has(unit.parentId) ? 1 : 0;
    const current = unitOverrides[id] ?? (depth === 0 || unit?.kind === 'secretariat' || unit?.kind === 'section');
    setUnitOverrides((state) => ({ ...state, [id]: !current }));
  };
  const toggleGroup = (id: string) => {
    setGroupOverrides((state) => ({ ...state, [id]: !(state[id] ?? false) }));
  };
  const expandAll = () => {
    setUnitOverrides(Object.fromEntries(units.map((unit) => [unit.id, true])));
    setGroupOverrides(Object.fromEntries(groups.map((group) => [group.id, true])));
  };
  const collapseAll = () => {
    setUnitOverrides(Object.fromEntries(units.map((unit) => [unit.id, unit.kind === 'root'])));
    setGroupOverrides(Object.fromEntries(groups.map((group) => [group.id, false])));
  };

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
            onClick={() => setView('directory')}
            aria-pressed={view === 'directory'}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              view === 'directory' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <List size={15} />
            {t('structure.directory')}
          </button>
        </div>
        {view === 'chart' && !isEmpty && (
          <>
            <button
              type="button"
              onClick={expandAll}
              className="rounded-full border border-ink-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 transition-colors hover:bg-ink-50"
            >
              {t('structure.expandAll')}
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="rounded-full border border-ink-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 transition-colors hover:bg-ink-50"
            >
              {t('structure.collapseAll')}
            </button>
          </>
        )}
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

      {!isEmpty && (
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <StatChip label={t('structure.approvedPosts')} value={approvedPosts} />
          <StatChip label={t('structure.occupied')} value={occupiedPosts} tone="success" />
          <StatChip label={t('structure.vacantPosts')} value={vacantPosts} tone={vacantPosts > 0 ? 'warning' : 'default'} />
          <StatChip label={t('structure.vacancyRate')} value={`${stats.vacancyRate ?? 0}%`} />
          <StatChip
            label={t('structure.leadershipRoles')}
            value={stats.leadershipPosts > 0 ? `${stats.leadershipOccupied}/${stats.leadershipPosts}` : '0'}
          />
        </div>
      )}

      {!isEmpty && governancePosts > 0 && (
        <p className="mt-3 text-xs text-ink-500">
          {t('structure.governancePosts')}: {governancePosts} · {t('structure.administrativePosts')}: {Math.max(0, approvedPosts - governancePosts)}
          {stats.leadershipPosts > 0
            ? ` · ${t('structure.leadershipRoles')}: ${stats.leadershipPosts}`
            : ''}
        </p>
      )}

      {isEmpty ? (
        <div className="mt-6 rounded-2xl border border-ink-100 bg-white px-5 py-10 text-center text-sm text-ink-500 shadow-card">
          {t('structure.empty')}
        </div>
      ) : view === 'chart' ? (
        <div className="mt-6">
          <ul className="space-y-5">
            {roots.map((unit) => (
              <UnitNode
                key={unit.id}
                unit={unit}
                depth={0}
                units={units}
                groups={groups}
                positions={positions}
                slotsByGroup={slotsByGroup}
                groupById={groupById}
                childUnitsByParent={childUnitsByParent}
                groupsByUnit={groupsByUnit}
                unitOverrides={unitOverrides}
                groupOverrides={groupOverrides}
                toggleUnit={toggleUnit}
                toggleGroup={toggleGroup}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-6">
          <DirectoryView units={units} groups={groups} positions={positions} />
        </div>
      )}
    </div>
  );
}
