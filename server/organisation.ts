import { createHash } from 'node:crypto';
import { prisma } from './prisma';
import { mediaUrl } from './media';
import { ApiError } from './validation';
import type {
  OrganisationPosition,
  OrganisationPositionGroup,
  OrganisationUnit,
  OrganisationVersion,
  Person,
  PositionAssignment,
} from './generated/prisma/client';

export const ORG_UNIT_KINDS = [
  'root',
  'governance',
  'committee',
  'secretariat',
  'corporate',
  'section',
  'unit',
  'department',
  'office',
  'other',
] as const;

export const ORG_POSITION_CATEGORIES = ['governance', 'leadership', 'management', 'officer', 'support'] as const;

export const ORG_EMPLOYMENT_TYPES = ['permanent', 'contract', 'wage', 'elected', 'appointed', 'volunteer', 'other'] as const;

export const ASSIGNMENT_TYPES = ['permanent', 'acting', 'interim', 'elected', 'appointed'] as const;

export const DEFAULT_ORG_TITLE_EN = 'Organisation structure';

export interface SnapshotHolder {
  personId: string;
  nameEn: string;
  nameDv: string;
  photoUrl: string | null;
  assignmentType: string;
  startDate: string;
}

export interface SnapshotUnit {
  id: string;
  code: string | null;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  kind: string;
  parentId: string | null;
  sortOrder: number;
}

export interface SnapshotGroup {
  id: string;
  unitId: string;
  code: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: string;
  isLeadership: boolean;
  countsInEstablishment: boolean;
  gradeRange: string;
  employmentType: string;
  reportsToGroupId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sortOrder: number;
  approvedQuantity: number;
  occupiedQuantity: number;
  vacantQuantity: number;
}

export interface SnapshotPosition {
  id: string;
  groupId: string;
  unitId: string;
  code: string | null;
  postNumber: number;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: string;
  isLeadership: boolean;
  grade: string;
  employmentType: string;
  reportsToPositionId: string | null;
  reportsToGroupId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sortOrder: number;
  vacant: boolean;
  holder: SnapshotHolder | null;
}

export interface SnapshotUnitStat {
  unitId: string;
  nameEn: string;
  nameDv: string;
  approved: number;
  occupied: number;
  vacant: number;
}

export interface SnapshotStats {
  units: number;
  positions: number;
  filled: number;
  vacant: number;
  groups: number;
  approvedPosts: number;
  occupiedPosts: number;
  vacantPosts: number;
  vacancyRate: number;
  leadershipPosts: number;
  leadershipOccupied: number;
  leadershipVacant: number;
  byUnit: SnapshotUnitStat[];
  byGrade: { grade: string; count: number }[];
  byEmploymentType: { employmentType: string; count: number }[];
}

export interface OrganisationSnapshot {
  schema: 2;
  fingerprint: string;
  generatedAt: string;
  titleEn: string;
  titleDv: string;
  units: SnapshotUnit[];
  groups: SnapshotGroup[];
  positions: SnapshotPosition[];
  stats: SnapshotStats;
}

export function emptyStats(units: SnapshotUnit[] = [], groups: SnapshotGroup[] = [], positions: SnapshotPosition[] = []): SnapshotStats {
  return snapshotStats(units, groups, positions);
}

export function snapshotStats(units: SnapshotUnit[], groups: SnapshotGroup[], positions: SnapshotPosition[]): SnapshotStats {
  const groupById = new Map(groups.map((group) => [group.id, group]));
  let approvedPosts = 0;
  let occupiedPosts = 0;
  let leadershipPosts = 0;
  let leadershipOccupied = 0;
  const unitTotals = new Map<string, SnapshotUnitStat>();
  const gradeTotals = new Map<string, number>();
  const employmentTotals = new Map<string, number>();
  let allOccupied = 0;

  for (const position of positions) {
    const group = groupById.get(position.groupId);
    const counts = group?.countsInEstablishment !== false;
    const occupied = position.holder !== null;
    if (occupied) allOccupied += 1;

    if (!counts) {
      leadershipPosts += 1;
      if (occupied) leadershipOccupied += 1;
      continue;
    }

    approvedPosts += 1;
    if (occupied) occupiedPosts += 1;

    let unit = unitTotals.get(position.unitId);
    if (!unit) {
      const source = units.find((item) => item.id === position.unitId);
      unit = {
        unitId: position.unitId,
        nameEn: source?.nameEn ?? '',
        nameDv: source?.nameDv ?? '',
        approved: 0,
        occupied: 0,
        vacant: 0,
      };
      unitTotals.set(position.unitId, unit);
    }
    unit.approved += 1;
    if (occupied) unit.occupied += 1;

    const grade = (position.grade || group?.gradeRange || 'Unspecified').trim() || 'Unspecified';
    gradeTotals.set(grade, (gradeTotals.get(grade) ?? 0) + 1);
    const employmentType = (position.employmentType || group?.employmentType || 'other').trim() || 'other';
    employmentTotals.set(employmentType, (employmentTotals.get(employmentType) ?? 0) + 1);
  }

  const vacantPosts = approvedPosts - occupiedPosts;
  const leadershipVacant = leadershipPosts - leadershipOccupied;
  for (const unit of unitTotals.values()) unit.vacant = unit.approved - unit.occupied;

  const unitSort = new Map(units.map((unit, index) => [unit.id, index]));
  return {
    units: units.length,
    positions: positions.length,
    filled: allOccupied,
    vacant: positions.length - allOccupied,
    groups: groups.length,
    approvedPosts,
    occupiedPosts,
    vacantPosts,
    vacancyRate: approvedPosts > 0 ? Math.round((vacantPosts / approvedPosts) * 1000) / 10 : 0,
    leadershipPosts,
    leadershipOccupied,
    leadershipVacant,
    byUnit: [...unitTotals.values()].sort(
      (a, b) => (unitSort.get(a.unitId) ?? 0) - (unitSort.get(b.unitId) ?? 0) || a.nameEn.localeCompare(b.nameEn)
    ),
    byGrade: [...gradeTotals.entries()]
      .map(([grade, count]) => ({ grade, count }))
      .sort((a, b) => b.count - a.count || a.grade.localeCompare(b.grade)),
    byEmploymentType: [...employmentTotals.entries()]
      .map(([employmentType, count]) => ({ employmentType, count }))
      .sort((a, b) => b.count - a.count || a.employmentType.localeCompare(b.employmentType)),
  };
}

function isoOrNull(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function applyGroupTotals(groups: SnapshotGroup[], positions: SnapshotPosition[]): SnapshotGroup[] {
  const totals = new Map<string, { approved: number; occupied: number }>();
  for (const position of positions) {
    const entry = totals.get(position.groupId) ?? { approved: 0, occupied: 0 };
    entry.approved += 1;
    if (position.holder) entry.occupied += 1;
    totals.set(position.groupId, entry);
  }
  return groups.map((group) => {
    const entry = totals.get(group.id) ?? { approved: 0, occupied: 0 };
    return {
      ...group,
      approvedQuantity: entry.approved,
      occupiedQuantity: entry.occupied,
      vacantQuantity: entry.approved - entry.occupied,
    };
  });
}

/** Builds the current working structure as a public-safe snapshot. */
export async function buildWorkingSnapshot(meta: { titleEn?: string; titleDv?: string } = {}): Promise<OrganisationSnapshot> {
  const [unitRows, groupRows, positionRows] = await Promise.all([
    prisma.organisationUnit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.organisationPositionGroup.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.organisationPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { postNumber: 'asc' }, { createdAt: 'asc' }],
      include: {
        group: true,
        assignments: {
          where: { isCurrent: true },
          take: 1,
          include: { person: true },
        },
      },
    }),
  ]);

  const activeUnitIds = new Set(unitRows.map((unit) => unit.id));
  const activeGroups = groupRows.filter((group) => activeUnitIds.has(group.unitId));
  const activeGroupIds = new Set(activeGroups.map((group) => group.id));
  const activePositions = positionRows.filter(
    (position) => activeUnitIds.has(position.unitId) && activeGroupIds.has(position.groupId) && position.group.isActive
  );
  const groupById = new Map(activeGroups.map((group) => [group.id, group]));

  const units: SnapshotUnit[] = unitRows.map((unit) => ({
    id: unit.id,
    code: unit.code,
    nameEn: unit.nameEn,
    nameDv: unit.nameDv,
    descriptionEn: unit.descriptionEn,
    descriptionDv: unit.descriptionDv,
    kind: unit.kind,
    parentId: unit.parentId && activeUnitIds.has(unit.parentId) ? unit.parentId : null,
    sortOrder: unit.sortOrder,
  }));

  const firstSlotByGroup = new Map<string, string>();
  for (const position of activePositions) {
    if (!firstSlotByGroup.has(position.groupId)) firstSlotByGroup.set(position.groupId, position.id);
  }

  const groups: SnapshotGroup[] = activeGroups.map((group) => {
    const parent = group.reportsToGroupId ? groupById.get(group.reportsToGroupId) : undefined;
    return {
      id: group.id,
      unitId: group.unitId,
      code: group.code,
      titleEn: group.titleEn,
      titleDv: group.titleDv,
      descriptionEn: group.descriptionEn,
      descriptionDv: group.descriptionDv,
      category: group.category,
      isLeadership: group.isLeadership,
      countsInEstablishment: group.countsInEstablishment,
      gradeRange: group.gradeRange,
      employmentType: group.employmentType,
      reportsToGroupId: parent ? parent.id : null,
      effectiveFrom: isoOrNull(group.effectiveFrom),
      effectiveTo: isoOrNull(group.effectiveTo),
      sortOrder: group.sortOrder,
      approvedQuantity: 0,
      occupiedQuantity: 0,
      vacantQuantity: 0,
    };
  });

  const positions: SnapshotPosition[] = activePositions.map((position) => {
    const group = position.group;
    const current = position.assignments[0];
    const holder: SnapshotHolder | null = current
      ? {
          personId: current.personId,
          nameEn: current.person.nameEn,
          nameDv: current.person.nameDv,
          photoUrl: current.person.photoFile ? mediaUrl(current.person.photoFile) : null,
          assignmentType: current.assignmentType,
          startDate: current.startDate.toISOString().slice(0, 10),
        }
      : null;
    const reportsToGroupId = group.reportsToGroupId && groupById.has(group.reportsToGroupId) ? group.reportsToGroupId : null;
    return {
      id: position.id,
      groupId: position.groupId,
      unitId: position.unitId,
      code: position.code,
      postNumber: position.postNumber,
      titleEn: group.titleEn,
      titleDv: group.titleDv,
      descriptionEn: group.descriptionEn,
      descriptionDv: group.descriptionDv,
      category: group.category,
      isLeadership: group.isLeadership,
      grade: position.grade,
      employmentType: position.employmentType || group.employmentType,
      reportsToPositionId: reportsToGroupId ? firstSlotByGroup.get(reportsToGroupId) ?? null : null,
      reportsToGroupId,
      effectiveFrom: isoOrNull(position.effectiveFrom) ?? isoOrNull(group.effectiveFrom),
      effectiveTo: isoOrNull(position.effectiveTo) ?? isoOrNull(group.effectiveTo),
      sortOrder: position.sortOrder,
      vacant: holder === null,
      holder,
    };
  });

  const withTotals = applyGroupTotals(groups, positions);
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ units, groups: withTotals, positions }))
    .digest('hex');

  return {
    schema: 2,
    fingerprint,
    generatedAt: new Date().toISOString(),
    titleEn: meta.titleEn ?? DEFAULT_ORG_TITLE_EN,
    titleDv: meta.titleDv ?? '',
    units,
    groups: withTotals,
    positions,
    stats: snapshotStats(units, withTotals, positions),
  };
}

/** Reads a stored snapshot safely (older/partial JSON falls back to an empty one). */
export function readStoredSnapshot(row: Pick<OrganisationVersion, 'snapshot' | 'titleEn' | 'titleDv'>): OrganisationSnapshot {
  const raw = row.snapshot as Record<string, unknown> | null;
  const units = Array.isArray(raw?.units) ? (raw.units as SnapshotUnit[]) : [];
  const rawPositions = Array.isArray(raw?.positions) ? (raw.positions as Partial<SnapshotPosition>[]) : [];
  const rawGroups = Array.isArray(raw?.groups) ? (raw.groups as Partial<SnapshotGroup>[]) : null;

  let groups: SnapshotGroup[];
  if (rawGroups) {
    groups = rawGroups.map((group) => ({
      id: String(group.id ?? ''),
      unitId: String(group.unitId ?? ''),
      code: group.code ?? null,
      titleEn: group.titleEn ?? '',
      titleDv: group.titleDv ?? '',
      descriptionEn: group.descriptionEn ?? '',
      descriptionDv: group.descriptionDv ?? '',
      category: group.category ?? 'officer',
      isLeadership: Boolean(group.isLeadership),
      countsInEstablishment: group.countsInEstablishment !== false,
      gradeRange: group.gradeRange ?? '',
      employmentType: group.employmentType ?? 'permanent',
      reportsToGroupId: group.reportsToGroupId ?? null,
      effectiveFrom: group.effectiveFrom ?? null,
      effectiveTo: group.effectiveTo ?? null,
      sortOrder: group.sortOrder ?? 0,
      approvedQuantity: group.approvedQuantity ?? 0,
      occupiedQuantity: group.occupiedQuantity ?? 0,
      vacantQuantity: group.vacantQuantity ?? 0,
    }));
  } else {
    // Schema 1 snapshots stored each position directly; expose each as a
    // one-slot position group so the current chart can still render them.
    groups = rawPositions.map((position) => ({
      id: String(position.id ?? ''),
      unitId: String(position.unitId ?? ''),
      code: position.code ?? null,
      titleEn: position.titleEn ?? '',
      titleDv: position.titleDv ?? '',
      descriptionEn: position.descriptionEn ?? '',
      descriptionDv: position.descriptionDv ?? '',
      category: position.category ?? 'officer',
      isLeadership: Boolean(position.isLeadership),
      countsInEstablishment: true,
      gradeRange: '',
      employmentType: 'permanent',
      reportsToGroupId: position.reportsToPositionId ?? null,
      effectiveFrom: null,
      effectiveTo: null,
      sortOrder: position.sortOrder ?? 0,
      approvedQuantity: 0,
      occupiedQuantity: 0,
      vacantQuantity: 0,
    }));
  }

  const positions: SnapshotPosition[] = rawPositions.map((position) => ({
    id: String(position.id ?? ''),
    groupId: String(position.groupId ?? position.id ?? ''),
    unitId: String(position.unitId ?? ''),
    code: position.code ?? null,
    postNumber: position.postNumber ?? 1,
    titleEn: position.titleEn ?? '',
    titleDv: position.titleDv ?? '',
    descriptionEn: position.descriptionEn ?? '',
    descriptionDv: position.descriptionDv ?? '',
    category: position.category ?? 'officer',
    isLeadership: Boolean(position.isLeadership),
    grade: position.grade ?? '',
    employmentType: position.employmentType ?? '',
    reportsToPositionId: position.reportsToPositionId ?? null,
    reportsToGroupId: position.reportsToGroupId ?? position.reportsToPositionId ?? null,
    effectiveFrom: position.effectiveFrom ?? null,
    effectiveTo: position.effectiveTo ?? null,
    sortOrder: position.sortOrder ?? 0,
    vacant: position.vacant ?? (position.holder === null || position.holder === undefined),
    holder: position.holder ?? null,
  }));

  const withTotals = applyGroupTotals(groups, positions);
  const stats = snapshotStats(units, withTotals, positions);

  return {
    schema: 2,
    fingerprint: typeof raw?.fingerprint === 'string' ? raw.fingerprint : '',
    generatedAt: typeof raw?.generatedAt === 'string' ? raw.generatedAt : '',
    titleEn: (raw?.titleEn as string | undefined) ?? row.titleEn ?? '',
    titleDv: (raw?.titleDv as string | undefined) ?? row.titleDv ?? '',
    units,
    groups: withTotals,
    positions,
    // Recompute from the snapshot contents so every reader gets the same
    // establishment totals even for older stored versions.
    stats,
  };
}

export async function latestPublishedVersion() {
  return prisma.organisationVersion.findFirst({
    where: { status: 'published' },
    orderBy: [{ publishedAt: 'desc' }, { versionNumber: 'desc' }],
  });
}

/** Payload for the public /api/structure endpoint (published snapshot only). */
export async function publicStructurePayload() {
  const version = await latestPublishedVersion();
  if (!version) {
    const stats = snapshotStats([], [], []);
    return {
      versionNumber: 0,
      versionId: null,
      titleEn: '',
      titleDv: '',
      publishedAt: null,
      approvedAt: null,
      generatedAt: null,
      fingerprint: '',
      units: [] as SnapshotUnit[],
      groups: [] as SnapshotGroup[],
      positions: [] as SnapshotPosition[],
      stats,
    };
  }
  const snapshot = readStoredSnapshot(version);
  return {
    versionNumber: version.versionNumber,
    versionId: version.id,
    titleEn: snapshot.titleEn,
    titleDv: snapshot.titleDv,
    publishedAt: version.publishedAt ? version.publishedAt.toISOString() : null,
    approvedAt: version.approvedAt ? version.approvedAt.toISOString() : null,
    generatedAt: snapshot.generatedAt || null,
    fingerprint: snapshot.fingerprint,
    units: snapshot.units,
    groups: snapshot.groups,
    positions: snapshot.positions,
    stats: snapshot.stats,
  };
}

// ---------- Admin working-structure DTOs ----------

export type AssignmentWithPerson = PositionAssignment & { person: Person };

export function positionAssignmentDto(row: AssignmentWithPerson) {
  return {
    id: row.id,
    positionId: row.positionId,
    personId: row.personId,
    personNameEn: row.person.nameEn,
    personNameDv: row.person.nameDv,
    personPhotoUrl: row.person.photoFile ? mediaUrl(row.person.photoFile) : null,
    assignmentType: row.assignmentType,
    startDate: row.startDate.toISOString().slice(0, 10),
    endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
    isCurrent: row.isCurrent,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function organisationUnitDto(row: OrganisationUnit) {
  return {
    id: row.id,
    code: row.code,
    nameEn: row.nameEn,
    nameDv: row.nameDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    kind: row.kind,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  };
}

export type GroupWithRelations = OrganisationPositionGroup & {
  unit?: OrganisationUnit | null;
  reportsTo?: OrganisationPositionGroup | null;
};

export function organisationGroupDto(
  row: GroupWithRelations,
  counts: { approved: number; occupied: number; vacant: number } = { approved: 0, occupied: 0, vacant: 0 }
) {
  return {
    id: row.id,
    unitId: row.unitId,
    unitNameEn: row.unit?.nameEn ?? '',
    unitNameDv: row.unit?.nameDv ?? '',
    code: row.code,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    category: row.category,
    isLeadership: row.isLeadership,
    countsInEstablishment: row.countsInEstablishment,
    gradeRange: row.gradeRange,
    employmentType: row.employmentType,
    reportsToGroupId: row.reportsToGroupId,
    reportsToGroupTitleEn: row.reportsTo?.titleEn ?? '',
    reportsToGroupTitleDv: row.reportsTo?.titleDv ?? '',
    effectiveFrom: isoOrNull(row.effectiveFrom),
    effectiveTo: isoOrNull(row.effectiveTo),
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    approvedQuantity: counts.approved,
    occupiedQuantity: counts.occupied,
    vacantQuantity: counts.vacant,
  };
}

export type PositionWithRelations = OrganisationPosition & {
  unit?: OrganisationUnit | null;
  group?: GroupWithRelations | null;
  assignments?: AssignmentWithPerson[];
};

export function organisationPositionDto(row: PositionWithRelations) {
  const assignments = (row.assignments ?? []).map(positionAssignmentDto);
  const group = row.group ?? null;
  return {
    id: row.id,
    groupId: row.groupId,
    groupTitleEn: group?.titleEn ?? row.titleEn,
    groupTitleDv: group?.titleDv ?? row.titleDv,
    unitId: row.unitId,
    unitNameEn: row.unit?.nameEn ?? group?.unit?.nameEn ?? '',
    unitNameDv: row.unit?.nameDv ?? group?.unit?.nameDv ?? '',
    code: row.code,
    postNumber: row.postNumber,
    titleEn: group?.titleEn ?? row.titleEn,
    titleDv: group?.titleDv ?? row.titleDv,
    descriptionEn: group?.descriptionEn ?? row.descriptionEn,
    descriptionDv: group?.descriptionDv ?? row.descriptionDv,
    category: group?.category ?? row.category,
    isLeadership: group?.isLeadership ?? row.isLeadership,
    grade: row.grade,
    employmentType: row.employmentType || group?.employmentType || 'permanent',
    reportsToPositionId: row.reportsToPositionId,
    reportsToGroupId: group?.reportsToGroupId ?? null,
    effectiveFrom: isoOrNull(row.effectiveFrom),
    effectiveTo: isoOrNull(row.effectiveTo),
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    countsInEstablishment: group?.countsInEstablishment ?? true,
    currentAssignment: assignments.find((assignment) => assignment.isCurrent) ?? null,
    assignments,
  };
}

export function organisationVersionSummaryDto(row: OrganisationVersion) {
  const snapshot = row.snapshot ? readStoredSnapshot(row) : null;
  return {
    id: row.id,
    versionNumber: row.versionNumber,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    status: row.status,
    changeSummary: row.changeSummary,
    createdByName: row.createdByName,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    submittedByName: row.submittedByName,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    approvedByName: row.approvedByName,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    stats: snapshot ? snapshot.stats : null,
    fingerprint: snapshot ? snapshot.fingerprint : null,
  };
}

export function organisationVersionDetailDto(row: OrganisationVersion) {
  return { ...organisationVersionSummaryDto(row), snapshot: readStoredSnapshot(row) };
}

export function organisationVersionSnapshotDto(row: OrganisationVersion) {
  return { ...organisationVersionSummaryDto(row), snapshot: readStoredSnapshot(row) };
}

/** Active establishment statistics for the working structure. */
export async function workingStats() {
  const snapshot = await buildWorkingSnapshot();
  return snapshot.stats;
}

export async function hasUnpublishedChanges(): Promise<boolean> {
  const [working, published] = await Promise.all([buildWorkingSnapshot(), latestPublishedVersion()]);
  if (!published) {
    return working.units.length > 0 || working.positions.length > 0;
  }
  return readStoredSnapshot(published).fingerprint !== working.fingerprint;
}

// ---------- Integrity checks ----------

/** Throws if moving unit `id` under `parentId` would create a cycle or orphan. */
export async function assertUnitParentValid(parentId: string | null, id?: string): Promise<void> {
  const seen = new Set<string>();
  for (let current = parentId; current; ) {
    if (current === id) throw new ApiError(400, 'A unit cannot sit under itself or one of its own sub-units.');
    if (seen.has(current)) throw new ApiError(400, 'That parent creates a loop in the unit hierarchy.');
    seen.add(current);
    const parent: { parentId: string | null } | null = await prisma.organisationUnit.findUnique({
      where: { id: current },
      select: { parentId: true },
    });
    if (!parent) throw new ApiError(400, 'That parent unit no longer exists.');
    current = parent.parentId;
  }
}

/** Throws if reporting group `reportsToId` would create a loop. */
export async function assertReportsToGroupValid(reportsToId: string | null, groupId?: string): Promise<void> {
  if (!reportsToId) return;
  if (reportsToId === groupId) throw new ApiError(400, 'A position group cannot report to itself.');
  const seen = new Set<string>();
  for (let current: string | null = reportsToId; current; ) {
    if (current === groupId) throw new ApiError(400, 'A position group cannot report to one of its own sub-groups.');
    if (seen.has(current)) throw new ApiError(400, 'That reporting line creates a loop.');
    seen.add(current);
    const row: { reportsToGroupId: string | null } | null = await prisma.organisationPositionGroup.findUnique({
      where: { id: current },
      select: { reportsToGroupId: true },
    });
    if (!row) throw new ApiError(400, 'The selected reporting group no longer exists.');
    current = row.reportsToGroupId;
  }
}

/** True when `error` is a Prisma unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === 'P2002');
}
