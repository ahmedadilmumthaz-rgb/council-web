import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../prisma';
import { audit } from '../audit';
import { requirePermission, type AuthedUser } from '../auth';
import { ApiError, asObject, dateOnly, integer, oneOf, text, type Body } from '../validation';
import type { Prisma } from '../generated/prisma/client';
import {
  ASSIGNMENT_TYPES,
  DEFAULT_ORG_TITLE_EN,
  ORG_POSITION_CATEGORIES,
  ORG_UNIT_KINDS,
  assertReportsToValid,
  assertUnitParentValid,
  buildWorkingSnapshot,
  hasUnpublishedChanges,
  isUniqueViolation,
  latestPublishedVersion,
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
  const value = text(body, key, { label, max: 40, required: false }).trim();
  return value ? value.toUpperCase() : null;
}

function optionalText(body: Body, key: string, label: string, max: number): string {
  return text(body, key, { label, max, required: false });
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

// ---------- Working structure ----------

organisationRouter.get('/', requireOrgView, async (_req, res) => {
  const [units, positions, stats, changes] = await Promise.all([
    prisma.organisationUnit.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.organisationPosition.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: positionInclude,
    }),
    workingStats(),
    hasUnpublishedChanges(),
  ]);
  res.json({
    units: units.map(organisationUnitDto),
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
    nameEn: text(body, 'nameEn', { label: 'Unit name (English)', max: 160 }),
    nameDv: text(body, 'nameDv', { label: 'Unit name (Dhivehi)', max: 160 }),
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
  const [children, positions] = await Promise.all([
    prisma.organisationUnit.count({ where: { parentId: id } }),
    prisma.organisationPosition.count({ where: { unitId: id } }),
  ]);
  if (children > 0) throw new ApiError(409, 'Move or delete the units under this one first.');
  if (positions > 0) throw new ApiError(409, 'Move or delete the positions in this unit first.');
  await prisma.organisationUnit.delete({ where: { id } });
  await audit(currentUser(res), 'organisation_unit.delete', 'organisation_unit', id, { nameEn: existing.nameEn });
  res.status(204).end();
});

// ---------- Positions ----------

async function positionData(body: Body, id?: string) {
  const unitId = uuidField(body, 'unitId', 'Unit');
  const unit = await prisma.organisationUnit.findUnique({ where: { id: unitId }, select: { id: true } });
  if (!unit) throw new ApiError(400, 'Select a valid unit.');
  const reportsToPositionId = uuidOrNull(body, 'reportsToPositionId', 'Reporting position');
  await assertReportsToValid(reportsToPositionId, id);
  return {
    unitId,
    code: optionalCode(body, 'code', 'Position code'),
    titleEn: text(body, 'titleEn', { label: 'Position title (English)', max: 160 }),
    titleDv: text(body, 'titleDv', { label: 'Position title (Dhivehi)', max: 160 }),
    descriptionEn: optionalText(body, 'descriptionEn', 'Position description (English)', 2000),
    descriptionDv: optionalText(body, 'descriptionDv', 'Position description (Dhivehi)', 2000),
    category: oneOf(body, 'category', ORG_POSITION_CATEGORIES, 'Category'),
    isLeadership: flag(body, 'isLeadership', false),
    reportsToPositionId,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
    isActive: flag(body, 'isActive', true),
  };
}

organisationRouter.post('/positions', requirePermission('people.manage'), async (req, res) => {
  const data = await positionData(asObject(req.body));
  const row = await prisma.organisationPosition.create({ data }).catch((error) => uniqueConflict(error, 'That position code is already in use.'));
  await audit(currentUser(res), 'organisation_position.create', 'organisation_position', row.id, { titleEn: row.titleEn });
  res.status(201).json(organisationPositionDto(await positionWithRelations(row.id)));
});

organisationRouter.put('/positions/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Position id');
  const existing = await prisma.organisationPosition.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That position no longer exists.');
  const data = await positionData(asObject(req.body), id);
  const row = await prisma.organisationPosition.update({ where: { id }, data }).catch((error) => uniqueConflict(error, 'That position code is already in use.'));
  await audit(currentUser(res), 'organisation_position.update', 'organisation_position', id, { titleEn: row.titleEn });
  res.json(organisationPositionDto(await positionWithRelations(id)));
});

organisationRouter.delete('/positions/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidValue(req.params.id, 'Position id');
  const existing = await prisma.organisationPosition.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That position no longer exists.');
  const [children, assignments] = await Promise.all([
    prisma.organisationPosition.count({ where: { reportsToPositionId: id } }),
    prisma.positionAssignment.count({ where: { positionId: id } }),
  ]);
  if (children > 0) throw new ApiError(409, 'Move the positions that report to this one first.');
  if (assignments > 0) {
    throw new ApiError(409, 'This position has assignment history, which must be preserved. Deactivate it instead of deleting it.');
  }
  await prisma.organisationPosition.delete({ where: { id } });
  await audit(currentUser(res), 'organisation_position.delete', 'organisation_position', id, { titleEn: existing.titleEn });
  res.status(204).end();
});

// ---------- Assignments ----------

organisationRouter.post('/positions/:id/assignments', requirePermission('people.manage'), async (req, res) => {
  const positionId = uuidValue(req.params.id, 'Position id');
  const body = asObject(req.body);
  const position = await prisma.organisationPosition.findUnique({ where: { id: positionId } });
  if (!position) throw new ApiError(404, 'That position no longer exists.');
  if (!position.isActive) throw new ApiError(409, 'Activate this position before assigning someone to it.');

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
        `This position is currently held by ${current.person.nameEn}. Use "Replace holder" to end that assignment and assign someone else.`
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
      throw new ApiError(409, 'This position already has a current holder. Reload and try again.');
    }
    throw error;
  }

  await audit(currentUser(res), 'organisation.assign', 'organisation_position', positionId, {
    person: person.nameEn,
    replaced: current?.person.nameEn ?? null,
    assignmentType,
  });
  res.status(201).json(organisationPositionDto(await positionWithRelations(positionId)));
});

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
  const titleEnInput = optionalText(body, 'titleEn', 'Title (English)', 160).trim();
  const titleDvInput = optionalText(body, 'titleDv', 'Title (Dhivehi)', 160).trim();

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

