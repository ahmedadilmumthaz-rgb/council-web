import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../prisma';
import { audit } from '../audit';
import { requirePermission, type AuthedUser } from '../auth';
import { ApiError, asObject, dateOnly, integer, oneOf, text, type Body } from '../validation';
import type { OrganisationPositionGroup, Prisma } from '../generated/prisma/client';
import {
  ASSIGNMENT_TYPES,
  DEFAULT_ORG_TITLE_EN,
  ORG_EMPLOYMENT_TYPES,
  ORG_POSITION_CATEGORIES,
  ORG_UNIT_KINDS,
  assertReportsToGroupValid,
  assertUnitParentValid,
  buildWorkingSnapshot,
  hasUnpublishedChanges,
  isUniqueViolation,
  latestPublishedVersion,
  organisationGroupDto,
  organisationPositionDto,
  organisationUnitDto,
  organisationVersionDetailDto,
  organisationVersionSnapshotDto,
  organisationVersionSummaryDto,
  workingStats,
} from '../organisation';

export const organisationRouter = Router();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function currentUser(res: Response): AuthedUser {
  return res.locals.user as AuthedUser;
}

function actorName(user: AuthedUser): string {
  return user.displayName || user.username;
}

function requireOrgView(_req: Request, res: Response, next: NextFunction): void {
  const user = res.locals.user as AuthedUser | undefined;
  if (!user || !(user.permissions.includes('people.manage') || user.permissions.includes('content.publish'))) {
    res.status(403).json({ error: 'You do not have permission to view the organisation structure.' });
    return;
  }
  next();
}

function uuidValue(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) throw new ApiError(400, `${label} is not valid.`);
  return value;
}

function uuidField(body: Body, key: string, label: string): string {
  return uuidValue(body[key], label);
}

function uuidOrNull(body: Body, key: string, label: string): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) throw new ApiError(400, `${label} is not valid.`);
  return value;
}

function flag(body: Body, key: string, fallback: boolean): boolean {
  const value = body[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') throw new ApiError(400, `${key} must be true or false.`);
  return value;
}

function optionalCode(body: Body, key: string, label: string): string | null {
  const value = text(body, key, { label, max: 60, required: false }).trim();
  return value ? value.toUpperCase() : null;
}

function optionalText(body: Body, key: string, label: string, max: number): string {
  return text(body, key, { label, max, required: false });
}

function optionalDate(body: Body, key: string, label: string): Date | null {
  return dateOnly(body, key, label, { required: false });
}

function assertDateRange(from: Date | null, to: Date | null, label: string): void {
  if (from && to && to.getTime() < from.getTime()) {
    throw new ApiError(400, `${label} end date cannot be before the start date.`);
  }
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function todayUtc(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

async function historyEntry(
  user: AuthedUser,
  versionId: string,
  action: string,
  fromStatus: string,
  toStatus: string,
  comment = ''
): Promise<void> {
  await prisma.workflowAction.create({
    data: {
      entityType: 'organisation',
      entityId: versionId,
      action,
      fromStatus,
      toStatus,
      comment,
      userId: user.id,
      username: user.username,
    },
  });
}

const positionInclude = {
  unit: true,
  group: { include: { unit: true, reportsTo: true } },
  assignments: {
    include: { person: true },
    orderBy: [{ isCurrent: 'desc' as const }, { startDate: 'desc' as const }],
  },
};

async function positionWithRelations(id: string) {
  const row = await prisma.organisationPosition.findUnique({ where: { id }, include: positionInclude });
  if (!row) throw new ApiError(404, 'That position no longer exists.');
  return row;
}

const groupInclude = { unit: true, reportsTo: true };

async function groupWithRelations(id: string) {
  const row = await prisma.organisationPositionGroup.findUnique({ where: { id }, include: groupInclude });
  if (!row) throw new ApiError(404, 'That position group no longer exists.');
  return row;
}

function generatedSlotCode(groupCode: string | null, postNumber: number): string | null {
  if (!groupCode) return null;
  return `${groupCode}-${String(postNumber).padStart(2, '0')}`;
}

function slotCreateData(group: OrganisationPositionGroup, postNumber: number) {
  return {
    unitId: group.unitId,
    groupId: group.id,
    postNumber,
    code: generatedSlotCode(group.code, postNumber),
    titleEn: group.titleEn,
    titleDv: group.titleDv,
    descriptionEn: group.descriptionEn,
    descriptionDv: group.descriptionDv,
    category: group.category,
    isLeadership: group.isLeadership,
    grade: '',
    employmentType: group.employmentType,
    effectiveFrom: group.effectiveFrom,
    effectiveTo: group.effectiveTo,
    sortOrder: group.sortOrder,
    isActive: true,
  };
}

// ---------- Working structure ----------

organisationRouter.get('/', requireOrgView, async (_req, res) => {
  const [units, groups, positions, stats, changes] = await Promise.all([
    prisma.organisationUnit.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.organisationPositionGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: groupInclude,
    }),
    prisma.organisationPosition.findMany({
      orderBy: [{ sortOrder: 'asc' }, { postNumber: 'asc' }, { createdAt: 'asc' }],
      include: positionInclude,
    }),
    workingStats(),
    hasUnpublishedChanges(),
  ]);

  const slotCounts = new Map<string, { approved: number; occupied: number; vacant: number }>();
  for (const position of positions) {
    if (!position.isActive) continue;
    const counts = slotCounts.get(position.groupId) ?? { approved: 0, occupied: 0, vacant: 0 };
    counts.approved += 1;
    if (position.assignments.some((assignment) => assignment.isCurrent)) counts.occupied += 1;
    slotCounts.set(position.groupId, counts);
  }
  for (const counts of slotCounts.values()) counts.vacant = counts.approved - counts.occupied;

  res.json({
    units: units.map(organisationUnitDto),
    groups: groups.map((group) => organisationGroupDto(group, slotCounts.get(group.id))),
    positions: positions.map(organisationPositionDto),
    stats,
    hasUnpublishedChanges: changes,
  });
});

organisationRouter.get('/overview', requireOrgView, async (_req, res) => {
  const [stats, changes, published, openDraft, pending, peopleCount] = await Promise.all([
    workingStats(),
    hasUnpublishedChanges(),
    latestPublishedVersion(),
    prisma.organisationVersion.findFirst({
      where: { status: { in: ['draft', 'changes_requested'] } },
      orderBy: { versionNumber: 'desc' },
    }),
    prisma.organisationVersion.findFirst({
      where: { status: 'submitted' },
      orderBy: { submittedAt: 'asc' },
    }),
    prisma.person.count(),
  ]);
  res.json({
    stats,
    peopleCount,
    hasUnpublishedChanges: changes,
    publishedVersion: published ? organisationVersionSummaryDto(published) : null,
    openDraft: openDraft ? organisationVersionSummaryDto(openDraft) : null,
    pendingReview: pending ? organisationVersionSummaryDto(pending) : null,
  });
});

organisationRouter.get('/preview', requireOrgView, async (_req, res) => {
  const snapshot = await buildWorkingSnapshot();
  res.json({ ...snapshot, isPreview: true });
});

// ---------- Units ----------

async function unitData(body: Body, id?: string) {
  const parentId = uuidOrNull(body, 'parentId', 'Parent unit');
  await assertUnitParentValid(parentId, id);
  if (parentId) {
    const exists = await prisma.organisationUnit.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!exists) throw new ApiError(400, 'That parent unit no longer exists.');
  }
  return {
    code: optionalCode(body, 'code', 'Unit code'),
    nameEn: text(body, 'nameEn', { label: 'Unit name (English)', max: 200 }),
    nameDv: text(body, 'nameDv', { label: 'Unit name (Dhivehi)', max: 200 }),
    descriptionEn: optionalText(body, 'descriptionEn', 'Unit description (English)', 1000),
    descriptionDv: optionalText(body, 'descriptionDv', 'Unit description (Dhivehi)', 1000),
    kind: oneOf(body, 'kind', ORG_UNIT_KINDS, 'Unit type'),
    parentId,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
    isActive: flag(body, 'isActive', true),
  };
}

function uniqueConflict(error: unknown, message: string): never {
  if (isUniqueViolation(error)) throw new ApiError(409, message);
  throw error;
}

organisationRouter.post('/units', requirePermission('people.manage'), async (req, res) => {
  const data = await unitData(asObject(req.body));
  const row = await prisma.organisationUnit.create({ data }).catch((error) => uniqueConflict(error, 'That unit code is already in use.'));
  await audit(currentUser(res), 'organisation_unit.create', 'organisation_unit', row.id, { nameEn: row.nameEn });
  res.status(201).json(organisationUnitDto(row));
});

organisationRouter.put('/units/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Unit id');
  const existing = await prisma.organisationUnit.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That unit no longer exists.');
  const data = await unitData(asObject(req.body), id);
  const row = await prisma.organisationUnit.update({ where: { id }, data }).catch((error) => uniqueConflict(error, 'That unit code is already in use.'));
  await audit(currentUser(res), 'organisation_unit.update', 'organisation_unit', id, { nameEn: row.nameEn });
  res.json(organisationUnitDto(row));
});

organisationRouter.delete('/units/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Unit id');
  const existing = await prisma.organisationUnit.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That unit no longer exists.');
  const [children, positions, groups] = await Promise.all([
    prisma.organisationUnit.count({ where: { parentId: id } }),
    prisma.organisationPosition.count({ where: { unitId: id } }),
    prisma.organisationPositionGroup.count({ where: { unitId: id } }),
  ]);
  if (children > 0) throw new ApiError(409, 'Move or delete the units under this one first.');
  if (positions > 0 || groups > 0) throw new ApiError(409, 'Move or delete the position groups in this unit first.');
  await prisma.organisationUnit.delete({ where: { id } });
  await audit(currentUser(res), 'organisation_unit.delete', 'organisation_unit', id, { nameEn: existing.nameEn });
  res.status(204).end();
});

// ---------- Position groups ----------

function parsedGroupQuantity(body: Body): number | null {
  const raw = body.approvedQuantity;
  if (raw === undefined || raw === null || raw === '') return null;
  return integer(body, 'approvedQuantity', 'Approved quantity', { min: 1, max: 500, fallback: 1 });
}

async function groupData(body: Body, id?: string) {
  const unitId = uuidField(body, 'unitId', 'Unit');
  const unit = await prisma.organisationUnit.findUnique({ where: { id: unitId }, select: { id: true } });
  if (!unit) throw new ApiError(400, 'Select a valid unit.');
  const reportsToGroupId = uuidOrNull(body, 'reportsToGroupId', 'Reporting group');
  await assertReportsToGroupValid(reportsToGroupId, id);
  if (reportsToGroupId) {
    const parent = await prisma.organisationPositionGroup.findUnique({ where: { id: reportsToGroupId }, select: { id: true } });
    if (!parent) throw new ApiError(400, 'That reporting group no longer exists.');
  }
  const effectiveFrom = optionalDate(body, 'effectiveFrom', 'Effective from');
  const effectiveTo = optionalDate(body, 'effectiveTo', 'Effective to');
  assertDateRange(effectiveFrom, effectiveTo, 'Effective dates');
  return {
    fields: {
      unitId,
      code: optionalCode(body, 'code', 'Group code'),
      titleEn: text(body, 'titleEn', { label: 'Position title (English)', max: 200 }),
      titleDv: text(body, 'titleDv', { label: 'Position title (Dhivehi)', max: 200 }),
      descriptionEn: optionalText(body, 'descriptionEn', 'Position description (English)', 2000),
      descriptionDv: optionalText(body, 'descriptionDv', 'Position description (Dhivehi)', 2000),
      category: oneOf(body, 'category', ORG_POSITION_CATEGORIES, 'Category'),
      isLeadership: flag(body, 'isLeadership', false),
      countsInEstablishment: flag(body, 'countsInEstablishment', true),
      gradeRange: optionalText(body, 'gradeRange', 'Grade / salary scale', 120),
      employmentType: oneOf(body, 'employmentType', ORG_EMPLOYMENT_TYPES, 'Employment type'),
      reportsToGroupId,
      effectiveFrom,
      effectiveTo,
      sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
      isActive: flag(body, 'isActive', true),
    },
    approvedQuantity: parsedGroupQuantity(body),
  };
}

organisationRouter.post('/groups', requirePermission('people.manage'), async (req, res) => {
  const { fields, approvedQuantity } = await groupData(asObject(req.body));
  const quantity = approvedQuantity ?? 1;
  const created = await prisma.$transaction(async (tx) => {
    const group = await tx.organisationPositionGroup.create({ data: fields }).catch((error) => uniqueConflict(error, 'That group code is already in use.'));
    for (let postNumber = 1; postNumber <= quantity; postNumber += 1) {
      await tx.organisationPosition.create({ data: slotCreateData(group, postNumber) });
    }
    return tx.organisationPositionGroup.findUniqueOrThrow({ where: { id: group.id }, include: groupInclude });
  });
  await audit(currentUser(res), 'organisation_group.create', 'organisation_group', created.id, {
    titleEn: created.titleEn,
    approvedQuantity: quantity,
  });
  res.status(201).json(organisationGroupDto(created, { approved: quantity, occupied: 0, vacant: quantity }));
});

organisationRouter.put('/groups/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Group id');
  const existing = await prisma.organisationPositionGroup.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That position group no longer exists.');
  const { fields, approvedQuantity } = await groupData(asObject(req.body), id);

  const counts = await prisma.$transaction(async (tx) => {
    const group = await tx.organisationPositionGroup.update({ where: { id }, data: fields });
    // Keep the slot title/category fields in sync for legacy readers and exports.
    await tx.organisationPosition.updateMany({
      where: { groupId: id },
      data: {
        unitId: group.unitId,
        titleEn: group.titleEn,
        titleDv: group.titleDv,
        descriptionEn: group.descriptionEn,
        descriptionDv: group.descriptionDv,
        category: group.category,
        isLeadership: group.isLeadership,
        sortOrder: group.sortOrder,
      },
    });

    if (approvedQuantity !== null) {
      const slots = await tx.organisationPosition.findMany({
        where: { groupId: id },
        orderBy: { postNumber: 'asc' },
        include: { assignments: { where: { isCurrent: true }, select: { id: true } } },
      });
      const activeSlots = slots.filter((slot) => slot.isActive);
      if (approvedQuantity > activeSlots.length) {
        const maxPost = slots.reduce((max, slot) => Math.max(max, slot.postNumber), 0);
        for (let index = 1; index <= approvedQuantity - activeSlots.length; index += 1) {
          const postNumber = maxPost + index;
          const data = slotCreateData(group, postNumber);
          if (data.effectiveFrom === null && group.effectiveFrom) data.effectiveFrom = group.effectiveFrom;
          if (data.effectiveTo === null && group.effectiveTo) data.effectiveTo = group.effectiveTo;
          await tx.organisationPosition.create({ data });
        }
      } else if (approvedQuantity < activeSlots.length) {
        const removals = activeSlots.slice(approvedQuantity);
        const occupied = removals.filter((slot) => slot.assignments.length > 0);
        if (occupied.length > 0) {
          throw new ApiError(
            409,
            `Cannot reduce the approved quantity: post(s) ${occupied
              .map((slot) => String(slot.postNumber).padStart(2, '0'))
              .join(', ')} still have a current holder. End or reassign those first.`
          );
        }
        for (const slot of removals) {
          const historyCount = await tx.positionAssignment.count({ where: { positionId: slot.id } });
          if (historyCount > 0) {
            await tx.organisationPosition.update({ where: { id: slot.id }, data: { isActive: false } });
          } else {
            await tx.organisationPosition.delete({ where: { id: slot.id } });
          }
        }
      }
    }

    const finalSlots = await tx.organisationPosition.findMany({
      where: { groupId: id, isActive: true },
      select: { id: true, assignments: { where: { isCurrent: true }, select: { id: true } } },
    });
    const occupiedCount = finalSlots.filter((slot) => slot.assignments.length > 0).length;
    return { approved: finalSlots.length, occupied: occupiedCount, vacant: finalSlots.length - occupiedCount };
  });

  await audit(currentUser(res), 'organisation_group.update', 'organisation_group', id, {
    titleEn: fields.titleEn,
    approvedQuantity: counts.approved,
  });
  res.json(organisationGroupDto(await groupWithRelations(id), counts));
});

organisationRouter.delete('/groups/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Group id');
  const existing = await prisma.organisationPositionGroup.findUnique({ where: { id }, include: { slots: { select: { id: true } } } });
  if (!existing) throw new ApiError(404, 'That position group no longer exists.');
  const [children, assignments] = await Promise.all([
    prisma.organisationPositionGroup.count({ where: { reportsToGroupId: id } }),
    prisma.positionAssignment.count({ where: { positionId: { in: existing.slots.map((slot) => slot.id) } } }),
  ]);
  if (children > 0) throw new ApiError(409, 'Move or delete the groups that report to this one first.');
  if (assignments > 0) {
    throw new ApiError(409, 'This position group has assignment history, which must be preserved. Deactivate it instead of deleting it.');
  }
  await prisma.$transaction([
    prisma.organisationPosition.deleteMany({ where: { groupId: id } }),
    prisma.organisationPositionGroup.delete({ where: { id } }),
  ]);
  await audit(currentUser(res), 'organisation_group.delete', 'organisation_group', id, { titleEn: existing.titleEn });
  res.status(204).end();
});

// ---------- Individual post slots ----------

async function slotUpdateData(body: Body, group: OrganisationPositionGroup) {
  const effectiveFrom = body.effectiveFrom === undefined ? undefined : optionalDate(body, 'effectiveFrom', 'Effective from');
  const effectiveTo = body.effectiveTo === undefined ? undefined : optionalDate(body, 'effectiveTo', 'Effective to');
  const from = effectiveFrom === undefined ? group.effectiveFrom : effectiveFrom;
  const to = effectiveTo === undefined ? group.effectiveTo : effectiveTo;
  assertDateRange(from, to, 'Effective dates');
  const data: Record<string, unknown> = {};
  if (body.code !== undefined) data.code = optionalCode(body, 'code', 'Post reference');
  if (body.grade !== undefined) data.grade = optionalText(body, 'grade', 'Grade', 80);
  if (body.employmentType !== undefined) {
    data.employmentType = oneOf(body, 'employmentType', ORG_EMPLOYMENT_TYPES, 'Employment type');
  }
  if (effectiveFrom !== undefined) data.effectiveFrom = effectiveFrom;
  if (effectiveTo !== undefined) data.effectiveTo = effectiveTo;
  if (body.sortOrder !== undefined) {
    data.sortOrder = integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 });
  }
  if (body.isActive !== undefined) data.isActive = flag(body, 'isActive', true);
  return data as Prisma.OrganisationPositionUpdateInput;
}

organisationRouter.post('/groups/:id/slots', requirePermission('people.manage'), async (req, res) => {
  const groupId = uuidValue(req.params.id, 'Group id');
  const group = await prisma.organisationPositionGroup.findUnique({ where: { id: groupId } });
  if (!group) throw new ApiError(404, 'That position group no longer exists.');
  if (!group.isActive) throw new ApiError(409, 'Activate this position group before adding posts.');
  const body = asObject(req.body);
  const last = await prisma.organisationPosition.findFirst({
    where: { groupId },
    orderBy: { postNumber: 'desc' },
    select: { postNumber: true },
  });
  const postNumber = (last?.postNumber ?? 0) + 1;
  const defaults = slotCreateData(group, postNumber);
  const code = body.code !== undefined ? optionalCode(body, 'code', 'Post reference') : defaults.code;
  const grade = body.grade !== undefined ? optionalText(body, 'grade', 'Grade', 80) : '';
  const employmentType =
    body.employmentType !== undefined
      ? oneOf(body, 'employmentType', ORG_EMPLOYMENT_TYPES, 'Employment type')
      : group.employmentType;
  const effectiveFrom = body.effectiveFrom !== undefined ? optionalDate(body, 'effectiveFrom', 'Effective from') : group.effectiveFrom;
  const effectiveTo = body.effectiveTo !== undefined ? optionalDate(body, 'effectiveTo', 'Effective to') : group.effectiveTo;
  assertDateRange(effectiveFrom, effectiveTo, 'Effective dates');
  const sortOrder = body.sortOrder !== undefined ? integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }) : group.sortOrder;
  const isActive = flag(body, 'isActive', true);
  const row = await prisma.organisationPosition
    .create({
      data: {
        unitId: group.unitId,
        groupId: group.id,
        postNumber,
        code,
        titleEn: group.titleEn,
        titleDv: group.titleDv,
        descriptionEn: group.descriptionEn,
        descriptionDv: group.descriptionDv,
        category: group.category,
        isLeadership: group.isLeadership,
        grade,
        employmentType,
        effectiveFrom,
        effectiveTo,
        sortOrder,
        isActive,
      },
    })
    .catch((error) => uniqueConflict(error, 'That post reference is already in use.'));
  await audit(currentUser(res), 'organisation_slot.create', 'organisation_position', row.id, {
    groupId,
    postNumber,
  });
  res.status(201).json(organisationPositionDto(await positionWithRelations(row.id)));
});

async function updateSlot(req: Request, res: Response) {
  const id = uuidValue(req.params.id, 'Post id');
  const existing = await prisma.organisationPosition.findUnique({ where: { id }, include: { group: true } });
  if (!existing) throw new ApiError(404, 'That position no longer exists.');
  const body = asObject(req.body);
  const data = await slotUpdateData(body, existing.group);
  if (data.isActive === false) {
    const current = await prisma.positionAssignment.count({ where: { positionId: id, isCurrent: true } });
    if (current > 0) throw new ApiError(409, 'End the current assignment before deactivating this post.');
  }
  const row = await prisma.organisationPosition
    .update({ where: { id }, data })
    .catch((error) => uniqueConflict(error, 'That post reference is already in use.'));
  await audit(currentUser(res), 'organisation_slot.update', 'organisation_position', id, {
    groupId: row.groupId,
    postNumber: row.postNumber,
  });
  res.json(organisationPositionDto(await positionWithRelations(row.id)));
}

organisationRouter.put('/slots/:id', requirePermission('people.manage'), updateSlot);

organisationRouter.delete('/slots/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Post id');
  const slot = await prisma.organisationPosition.findUnique({ where: { id } });
  if (!slot) throw new ApiError(404, 'That position no longer exists.');
  const assignments = await prisma.positionAssignment.count({ where: { positionId: id } });
  if (assignments > 0) {
    throw new ApiError(409, 'This post has assignment history, which must be preserved. Deactivate it instead of deleting it.');
  }
  await prisma.organisationPosition.delete({ where: { id } });
  await audit(currentUser(res), 'organisation_slot.delete', 'organisation_position', id, {
    groupId: slot.groupId,
    postNumber: slot.postNumber,
  });
  res.status(204).end();
});

organisationRouter.delete('/positions/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Position id');
  const slot = await prisma.organisationPosition.findUnique({ where: { id } });
  if (!slot) throw new ApiError(404, 'That position no longer exists.');
  const children = await prisma.organisationPositionGroup.count({ where: { reportsToGroupId: slot.groupId } });
  const assignmentCount = await prisma.positionAssignment.count({ where: { positionId: id } });
  if (assignmentCount > 0) {
    throw new ApiError(409, 'This position has assignment history, which must be preserved. Deactivate it instead of deleting it.');
  }
  if (children > 0 && (await prisma.organisationPosition.count({ where: { groupId: slot.groupId, isActive: true } })) <= 1) {
    throw new ApiError(409, 'Move the position groups that report to this one first.');
  }
  await prisma.$transaction(async (tx) => {
    await tx.organisationPosition.delete({ where: { id } });
    const remaining = await tx.organisationPosition.count({ where: { groupId: slot.groupId } });
    if (remaining === 0) await tx.organisationPositionGroup.delete({ where: { id: slot.groupId } });
  });
  await audit(currentUser(res), 'organisation_position.delete', 'organisation_position', id, { titleEn: slot.titleEn });
  res.status(204).end();
});

// Legacy single-post create used by older clients/tests: creates a one-post group.
async function legacyPositionData(body: Body, groupId?: string, currentGroupCode?: string | null) {
  const unitId = uuidField(body, 'unitId', 'Unit');
  const unit = await prisma.organisationUnit.findUnique({ where: { id: unitId }, select: { id: true } });
  if (!unit) throw new ApiError(400, 'Select a valid unit.');
  const reportsToPositionId = uuidOrNull(body, 'reportsToPositionId', 'Reporting position');
  let reportsToGroupId: string | null = null;
  if (reportsToPositionId) {
    const parentSlot = await prisma.organisationPosition.findUnique({
      where: { id: reportsToPositionId },
      select: { groupId: true },
    });
    if (!parentSlot) throw new ApiError(400, 'The selected reporting position no longer exists.');
    reportsToGroupId = parentSlot.groupId;
  }
  await assertReportsToGroupValid(reportsToGroupId, groupId);
  return {
    unitId,
    groupCode: currentGroupCode ?? optionalCode(body, 'code', 'Position code'),
    slotCode: optionalCode(body, 'code', 'Position code'),
    titleEn: text(body, 'titleEn', { label: 'Position title (English)', max: 200 }),
    titleDv: text(body, 'titleDv', { label: 'Position title (Dhivehi)', max: 200 }),
    descriptionEn: optionalText(body, 'descriptionEn', 'Position description (English)', 2000),
    descriptionDv: optionalText(body, 'descriptionDv', 'Position description (Dhivehi)', 2000),
    category: oneOf(body, 'category', ORG_POSITION_CATEGORIES, 'Category'),
    isLeadership: flag(body, 'isLeadership', false),
    reportsToPositionId,
    reportsToGroupId,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
    isActive: flag(body, 'isActive', true),
  };
}

organisationRouter.post('/positions', requirePermission('people.manage'), async (req, res) => {
  const data = await legacyPositionData(asObject(req.body));
  const created = await prisma.$transaction(async (tx) => {
    const group = await tx.organisationPositionGroup
      .create({
        data: {
          unitId: data.unitId,
          code: data.groupCode ? `G-${data.groupCode}` : null,
          titleEn: data.titleEn,
          titleDv: data.titleDv,
          descriptionEn: data.descriptionEn,
          descriptionDv: data.descriptionDv,
          category: data.category,
          isLeadership: data.isLeadership,
          countsInEstablishment: true,
          gradeRange: '',
          employmentType: 'permanent',
          reportsToGroupId: data.reportsToGroupId,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        },
      })
      .catch((error) => uniqueConflict(error, 'That position code is already in use.'));
    const slot = await tx.organisationPosition
      .create({
        data: {
          unitId: data.unitId,
          groupId: group.id,
          postNumber: 1,
          code: data.slotCode,
          titleEn: data.titleEn,
          titleDv: data.titleDv,
          descriptionEn: data.descriptionEn,
          descriptionDv: data.descriptionDv,
          category: data.category,
          isLeadership: data.isLeadership,
          grade: '',
          employmentType: 'permanent',
          reportsToPositionId: data.reportsToPositionId,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        },
      })
      .catch((error) => uniqueConflict(error, 'That position code is already in use.'));
    return slot;
  });
  await audit(currentUser(res), 'organisation_position.create', 'organisation_position', created.id, { titleEn: created.titleEn });
  res.status(201).json(organisationPositionDto(await positionWithRelations(created.id)));
});

// Legacy position update: updates the slot's group (title, reporting line, etc.)
// plus the slot itself so older clients keep working with position groups.
organisationRouter.put('/positions/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Position id');
  const existing = await prisma.organisationPosition.findUnique({ where: { id }, include: { group: true } });
  if (!existing) throw new ApiError(404, 'That position no longer exists.');
  const data = await legacyPositionData(asObject(req.body), existing.groupId, existing.group.code);
  await prisma.$transaction(async (tx) => {
    await tx.organisationPositionGroup.update({
      where: { id: existing.groupId },
      data: {
        unitId: data.unitId,
        titleEn: data.titleEn,
        titleDv: data.titleDv,
        descriptionEn: data.descriptionEn,
        descriptionDv: data.descriptionDv,
        category: data.category,
        isLeadership: data.isLeadership,
        reportsToGroupId: data.reportsToGroupId,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
    });
    await tx.organisationPosition.update({
      where: { id },
      data: {
        unitId: data.unitId,
        code: data.slotCode,
        titleEn: data.titleEn,
        titleDv: data.titleDv,
        descriptionEn: data.descriptionEn,
        descriptionDv: data.descriptionDv,
        category: data.category,
        isLeadership: data.isLeadership,
        reportsToPositionId: data.reportsToPositionId,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
    });
  });
  await audit(currentUser(res), 'organisation_position.update', 'organisation_position', id, { titleEn: data.titleEn });
  res.json(organisationPositionDto(await positionWithRelations(id)));
});

// Assignments use the individual post slot id.

const assignHandler = async (req: Request, res: Response) => {
  const positionId = uuidValue(req.params.id, 'Post id');
  const body = asObject(req.body);
  const slot = await prisma.organisationPosition.findUnique({ where: { id: positionId }, include: { group: true } });
  if (!slot) throw new ApiError(404, 'That position no longer exists.');
  if (!slot.isActive) throw new ApiError(409, 'Activate this post before assigning someone to it.');
  if (!slot.group.isActive) throw new ApiError(409, 'Activate the position group before assigning someone to it.');

  const personId = uuidField(body, 'personId', 'Person');
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) throw new ApiError(400, 'Select a valid person.');
  if (!person.isActive) throw new ApiError(400, 'Select an active person.');

  const assignmentType = body.assignmentType === undefined ? 'permanent' : oneOf(body, 'assignmentType', ASSIGNMENT_TYPES, 'Assignment type');
  const startDate = dateOnly(body, 'startDate', 'Start date', { required: true }) as Date;
  const notes = optionalText(body, 'notes', 'Notes', 1000).trim();
  const replace = body.replace === true;

  const current = await prisma.positionAssignment.findFirst({
    where: { positionId, isCurrent: true },
    include: { person: true },
  });
  if (current) {
    if (!replace) {
      throw new ApiError(
        409,
        `This post is currently held by ${current.person.nameEn}. Use "Replace holder" to end that assignment and assign someone else.`
      );
    }
    if (startDate.getTime() < current.startDate.getTime()) {
      throw new ApiError(400, 'The new start date cannot be before the current assignment start date.');
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (current && replace) {
        await tx.positionAssignment.update({
          where: { id: current.id },
          data: { isCurrent: false, endDate: startDate },
        });
      }
      await tx.positionAssignment.create({
        data: { positionId, personId, assignmentType, startDate, notes, isCurrent: true },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'This post already has a current holder. Reload and try again.');
    }
    throw error;
  }

  await audit(currentUser(res), 'organisation.assign', 'organisation_position', positionId, {
    person: person.nameEn,
    replaced: current?.person.nameEn ?? null,
    assignmentType,
  });
  res.status(201).json(organisationPositionDto(await positionWithRelations(positionId)));
};

organisationRouter.post('/positions/:id/assignments', requirePermission('people.manage'), assignHandler);
organisationRouter.post('/slots/:id/assignments', requirePermission('people.manage'), assignHandler);

organisationRouter.post('/assignments/:id/end', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Assignment id');
  const body = asObject(req.body);
  const assignment = await prisma.positionAssignment.findUnique({ where: { id }, include: { person: true } });
  if (!assignment) throw new ApiError(404, 'That assignment no longer exists.');
  if (!assignment.isCurrent) throw new ApiError(409, 'This assignment has already ended.');

  const requested = body.endDate ? (dateOnly(body, 'endDate', 'End date') as Date) : todayUtc();
  if (requested.getTime() < assignment.startDate.getTime()) {
    throw new ApiError(400, 'The end date cannot be before the start date.');
  }
  if (requested.getTime() > todayUtc().getTime()) {
    throw new ApiError(400, 'The end date cannot be in the future.');
  }

  await prisma.positionAssignment.update({ where: { id }, data: { isCurrent: false, endDate: requested } });
  await audit(currentUser(res), 'organisation.unassign', 'organisation_position', assignment.positionId, {
    person: assignment.person.nameEn,
    endDate: isoDate(requested),
  });
  res.json(organisationPositionDto(await positionWithRelations(assignment.positionId)));
});

organisationRouter.delete('/assignments/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Assignment id');
  const assignment = await prisma.positionAssignment.findUnique({ where: { id }, include: { person: true } });
  if (!assignment) throw new ApiError(404, 'That assignment no longer exists.');
  if (!assignment.isCurrent) {
    throw new ApiError(409, 'Historical assignments are kept for the record and cannot be deleted. End current assignments instead.');
  }
  await prisma.positionAssignment.delete({ where: { id } });
  await audit(currentUser(res), 'organisation.assignment_delete', 'organisation_position', assignment.positionId, {
    person: assignment.person.nameEn,
  });
  res.status(204).end();
});

// ---------- Versions: draft -> review -> publish ----------

organisationRouter.get('/versions', requireOrgView, async (_req, res) => {
  const rows = await prisma.organisationVersion.findMany({ orderBy: { versionNumber: 'desc' } });
  res.json(rows.map(organisationVersionSummaryDto));
});

organisationRouter.get('/review-queue', requirePermission('content.publish'), async (_req, res) => {
  const rows = await prisma.organisationVersion.findMany({
    where: { status: 'submitted' },
    orderBy: { submittedAt: 'asc' },
  });
  const items = await Promise.all(
    rows.map(async (row) => {
      const submission = await prisma.workflowAction.findFirst({
        where: { entityType: 'organisation', entityId: row.id, action: 'submit' },
        orderBy: { createdAt: 'desc' },
      });
      return {
        ...organisationVersionSnapshotDto(row),
        submittedBy: row.submittedByName,
        submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
        comment: submission?.comment ?? '',
      };
    })
  );
  res.json(items);
});

organisationRouter.get('/versions/:id', requireOrgView, async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  res.json(organisationVersionDetailDto(row));
});

organisationRouter.post('/versions/draft', requirePermission('people.manage'), async (req, res) => {
  const user = currentUser(res);
  const body = asObject(req.body);
  const changeSummary = optionalText(body, 'changeSummary', 'Change summary', 2000).trim();
  const titleEnInput = optionalText(body, 'titleEn', 'Title (English)', 200).trim();
  const titleDvInput = optionalText(body, 'titleDv', 'Title (Dhivehi)', 200).trim();

  const existing = await prisma.organisationVersion.findFirst({
    where: { status: { in: ['draft', 'changes_requested'] } },
    orderBy: { versionNumber: 'desc' },
  });
  const titleEn = titleEnInput || existing?.titleEn || DEFAULT_ORG_TITLE_EN;
  const titleDv = titleDvInput || existing?.titleDv || '';
  const snapshot = await buildWorkingSnapshot({ titleEn, titleDv });

  if (existing) {
    const row = await prisma.organisationVersion.update({
      where: { id: existing.id },
      data: {
        titleEn,
        titleDv,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        changeSummary: changeSummary || existing.changeSummary,
      },
    });
    await historyEntry(user, row.id, 'refresh', existing.status, existing.status);
    await audit(user, 'organisation_version.refresh', 'organisation_version', row.id, { versionNumber: row.versionNumber });
    res.json(organisationVersionDetailDto(row));
    return;
  }

  const latest = await prisma.organisationVersion.aggregate({ _max: { versionNumber: true } });
  const versionNumber = (latest._max.versionNumber ?? 0) + 1;
  try {
    const row = await prisma.organisationVersion.create({
      data: {
        versionNumber,
        titleEn,
        titleDv,
        status: 'draft',
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        changeSummary,
        createdByName: actorName(user),
      },
    });
    await historyEntry(user, row.id, 'draft', 'none', 'draft');
    await audit(user, 'organisation_version.draft', 'organisation_version', row.id, { versionNumber });
    res.status(201).json(organisationVersionDetailDto(row));
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'Another draft was saved at the same time. Reload and try again.');
    }
    throw error;
  }
});

organisationRouter.post('/versions/:id/submit', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const user = currentUser(res);
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  if (row.status !== 'draft' && row.status !== 'changes_requested') {
    throw new ApiError(409, 'Only a draft or a version with requested changes can be submitted for review.');
  }
  const snapshot = await buildWorkingSnapshot({ titleEn: row.titleEn, titleDv: row.titleDv });
  const updated = await prisma.organisationVersion.update({
    where: { id },
    data: {
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
      status: 'submitted',
      submittedAt: new Date(),
      submittedByName: actorName(user),
    },
  });
  await historyEntry(user, id, 'submit', row.status, 'submitted');
  await audit(user, 'organisation_version.submit', 'organisation_version', id, { versionNumber: row.versionNumber });
  res.json(organisationVersionDetailDto(updated));
});

organisationRouter.post('/versions/:id/withdraw', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const user = currentUser(res);
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  if (row.status !== 'submitted') throw new ApiError(409, 'Only a version waiting for review can be withdrawn.');
  const updated = await prisma.organisationVersion.update({
    where: { id },
    data: { status: 'draft', submittedAt: null, submittedByName: '' },
  });
  await historyEntry(user, id, 'withdraw', 'submitted', 'draft');
  await audit(user, 'organisation_version.withdraw', 'organisation_version', id, { versionNumber: row.versionNumber });
  res.json(organisationVersionDetailDto(updated));
});

organisationRouter.post('/versions/:id/request-changes', requirePermission('content.publish'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const user = currentUser(res);
  const body = asObject(req.body);
  const comment = text(body, 'comment', { label: 'Comment', max: 2000 });
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  if (row.status !== 'submitted') throw new ApiError(409, 'Only a version waiting for review can have changes requested.');
  const updated = await prisma.organisationVersion.update({ where: { id }, data: { status: 'changes_requested' } });
  await historyEntry(user, id, 'request-changes', 'submitted', 'changes_requested', comment);
  await audit(user, 'organisation_version.request_changes', 'organisation_version', id, { versionNumber: row.versionNumber });
  res.json(organisationVersionDetailDto(updated));
});

organisationRouter.post('/versions/:id/approve', requirePermission('content.publish'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const user = currentUser(res);
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  if (row.status !== 'submitted') throw new ApiError(409, 'Only a version waiting for review can be approved and published.');
  if (!row.snapshot || typeof row.snapshot !== 'object') {
    throw new ApiError(409, 'The submitted snapshot is missing. Ask the editor to resubmit it.');
  }
  const now = new Date();
  const [, updated] = await prisma.$transaction([
    prisma.organisationVersion.updateMany({ where: { status: 'published', id: { not: id } }, data: { status: 'archived' } }),
    prisma.organisationVersion.update({
      where: { id },
      data: { status: 'published', approvedAt: now, approvedByName: actorName(user), publishedAt: now },
    }),
  ]);
  await historyEntry(user, id, 'approve', 'submitted', 'published');
  await audit(user, 'organisation_version.publish', 'organisation_version', id, { versionNumber: row.versionNumber });
  res.json(organisationVersionDetailDto(updated));
});

organisationRouter.delete('/versions/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Version id');
  const user = currentUser(res);
  const row = await prisma.organisationVersion.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'That version no longer exists.');
  if (row.status !== 'draft' && row.status !== 'changes_requested') {
    throw new ApiError(409, 'Only a draft can be discarded. Submitted, published and archived versions are kept.');
  }
  await prisma.$transaction([
    prisma.workflowAction.deleteMany({ where: { entityType: 'organisation', entityId: id } }),
    prisma.organisationVersion.delete({ where: { id } }),
  ]);
  await audit(user, 'organisation_version.discard', 'organisation_version', id, { versionNumber: row.versionNumber });
  res.status(204).end();
});
