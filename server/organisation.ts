import { createHash } from 'node:crypto';
import { prisma } from './prisma';
import { mediaUrl } from './media';
import { ApiError } from './validation';
import type {
  OrganisationPosition,
  OrganisationUnit,
  OrganisationVersion,
  Person,
  PositionAssignment,
} from './generated/prisma/client';

export const ORG_UNIT_KINDS = ['secretariat', 'department', 'office', 'committee', 'other'] as const;
export const ORG_POSITION_CATEGORIES = ['leadership', 'management', 'officer', 'support'] as const;
export const ASSIGNMENT_TYPES = ['permanent', 'acting', 'interim'] as const;

export const DEFAULT_ORG_TITLE_EN = 'Organisation structure';

// The public-safe snapshot stored on a published version. No email, phone,
// biography or internal note ever enters this object.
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

export interface SnapshotPosition {
  id: string;
  unitId: string;
  code: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: string;
  isLeadership: boolean;
  reportsToPositionId: string | null;
  sortOrder: number;
  vacant: boolean;
  holder: SnapshotHolder | null;
}

export interface OrganisationSnapshot {
  schema: 1;
  fingerprint: string;
  generatedAt: string;
  titleEn: string;
  titleDv: string;
  units: SnapshotUnit[];
  positions: SnapshotPosition[];
  stats: { units: number; positions: number; filled: number; vacant: number };
}

export function snapshotStats(units: SnapshotUnit[], positions: SnapshotPosition[]) {
  const filled = positions.filter((position) => position.holder !== null).length;
  return { units: units.length, positions: positions.length, filled, vacant: positions.length - filled };
}

/** Builds the current working structure as a public-safe snapshot. */
export async function buildWorkingSnapshot(meta: { titleEn?: string; titleDv?: string } = {}): Promise<OrganisationSnapshot> {
  const [unitRows, positionRows] = await Promise.all([
    prisma.organisationUnit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.organisationPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        assignments: {
          where: { isCurrent: true },
          take: 1,
          include: { person: true },
        },
      },
    }),
  ]);

  const activeUnitIds = new Set(unitRows.map((unit) => unit.id));
  const activePositions = positionRows.filter((position) => activeUnitIds.has(position.unitId));
  const activePositionIds = new Set(activePositions.map((position) => position.id));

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

  const positions: SnapshotPosition[] = activePositions.map((position) => {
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
    return {
      id: position.id,
      unitId: position.unitId,
      code: position.code,
      titleEn: position.titleEn,
      titleDv: position.titleDv,
      descriptionEn: position.descriptionEn,
      descriptionDv: position.descriptionDv,
      category: position.category,
      isLeadership: position.isLeadership,
      reportsToPositionId:
        position.reportsToPositionId && activePositionIds.has(position.reportsToPositionId)
          ? position.reportsToPositionId
          : null,
      sortOrder: position.sortOrder,
      vacant: holder === null,
      holder,
    };
  });

  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ units, positions }))
    .digest('hex');

  return {
    schema: 1,
    fingerprint,
    generatedAt: new Date().toISOString(),
    titleEn: meta.titleEn ?? DEFAULT_ORG_TITLE_EN,
    titleDv: meta.titleDv ?? '',
    units,
    positions,
    stats: snapshotStats(units, positions),
  };
}

/** Reads a stored snapshot safely (older/partial JSON falls back to an empty one). */
export function readStoredSnapshot(row: Pick<OrganisationVersion, 'snapshot' | 'titleEn' | 'titleDv'>): OrganisationSnapshot {
  const raw = row.snapshot as Partial<OrganisationSnapshot> | null;
  const units = Array.isArray(raw?.units) ? raw.units : [];
  const positions = Array.isArray(raw?.positions) ? raw.positions : [];
  return {
    schema: 1,
    fingerprint: typeof raw?.fingerprint === 'string' ? raw.fingerprint : '',
    generatedAt: typeof raw?.generatedAt === 'string' ? raw.generatedAt : '',
    titleEn: (raw?.titleEn ?? row.titleEn) || '',
    titleDv: (raw?.titleDv ?? row.titleDv) || '',
    units,
    positions,
    stats: raw?.stats ?? snapshotStats(units, positions),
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
      positions: [] as SnapshotPosition[],
      stats: { units: 0, positions: 0, filled: 0, vacant: 0 },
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

export function organisationPositionDto(
  row: OrganisationPosition & { unit?: OrganisationUnit | null; assignments?: AssignmentWithPerson[] }
) {
  const assignments = (row.assignments ?? []).map(positionAssignmentDto);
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
    reportsToPositionId: row.reportsToPositionId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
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

/** Active positions and how many are filled/vacant. */
export async function workingStats() {
  const [units, positions] = await Promise.all([
    prisma.organisationUnit.count({ where: { isActive: true } }),
    prisma.organisationPosition.findMany({
      where: { isActive: true },
      select: { id: true, _count: { select: { assignments: { where: { isCurrent: true } } } } },
    }),
  ]);
  const filled = positions.filter((position) => position._count.assignments > 0).length;
  return { units, positions: positions.length, filled, vacant: positions.length - filled };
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

/** Throws if `positionId` reporting to `reportsToId` would create a loop. */
export async function assertReportsToValid(reportsToId: string | null, positionId?: string): Promise<void> {
  if (!reportsToId) return;
  if (reportsToId === positionId) throw new ApiError(400, 'A position cannot report to itself.');
  const seen = new Set<string>();
  for (let current: string | null = reportsToId; current; ) {
    if (current === positionId) throw new ApiError(400, 'A position cannot report to one of its own sub-positions.');
    if (seen.has(current)) throw new ApiError(400, 'That reporting line creates a loop.');
    seen.add(current);
    const row: { reportsToPositionId: string | null } | null = await prisma.organisationPosition.findUnique({
      where: { id: current },
      select: { reportsToPositionId: true },
    });
    if (!row) throw new ApiError(400, 'The selected reporting position no longer exists.');
    current = row.reportsToPositionId;
  }
}

/** True when `error` is a Prisma unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === 'P2002');
}
