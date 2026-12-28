import { Router, type NextFunction, type Request, type Response } from 'express';
import { audit } from './audit';
import { requirePermission, type AuthedUser } from './auth';
import type { PermissionKey } from './authz';
import type { Prisma } from './generated/prisma/client';
import { prisma } from './prisma';
import { eventDto, galleryDto, newsArticleDto, reportDto, resolutionDto, serviceDto, sittingDto } from './serialize';
import { ApiError, asObject, text } from './validation';

export const PUBLISH_PERMISSION: PermissionKey = 'content.publish';

interface Content {
  isPublished: boolean;
  titleEn: string;
  titleDv: string;
  dto: object;
  /** Which body's approver is needed. Unset for website content. */
  body?: GoverningBody;
}

type GoverningBody = 'council' | 'wdc';

interface EntityType {
  permission: PermissionKey;
  /** Request body field that publishes this type. */
  publishField: 'isPublished' | 'isPublic';
  find: (id: string) => Promise<Content | null>;
  publish: (id: string) => Promise<unknown>;
  /** The body a save would move the record to, if the request says. */
  requestedBody?: (input: Record<string, unknown>) => Promise<GoverningBody | undefined>;
}

const publishData = { isPublished: true };

/** Content types that go through review. Keys match their admin route prefix. */
export const WORKFLOW_TYPES: Record<string, EntityType> = {
  news: {
    permission: 'news.manage',
    publishField: 'isPublished',
    find: async (id) => {
      const row = await prisma.newsArticle.findUnique({ where: { id } });
      return row && { isPublished: row.isPublished, titleEn: row.titleEn, titleDv: row.titleDv, dto: newsArticleDto(row) };
    },
    publish: (id) => prisma.newsArticle.update({ where: { id }, data: publishData }),
  },
  events: {
    permission: 'events.manage',
    publishField: 'isPublished',
    find: async (id) => {
      const row = await prisma.event.findUnique({ where: { id } });
      return row && { isPublished: row.isPublished, titleEn: row.titleEn, titleDv: row.titleDv, dto: eventDto(row) };
    },
    publish: (id) => prisma.event.update({ where: { id }, data: publishData }),
  },
  services: {
    permission: 'services.manage',
    publishField: 'isPublished',
    find: async (id) => {
      const row = await prisma.service.findUnique({ where: { id } });
      return row && { isPublished: row.isPublished, titleEn: row.nameEn, titleDv: row.nameDv, dto: serviceDto(row) };
    },
    publish: (id) => prisma.service.update({ where: { id }, data: publishData }),
  },
  galleries: {
    permission: 'galleries.manage',
    publishField: 'isPublished',
    find: async (id) => {
      const row = await prisma.gallery.findUnique({
        where: { id },
        include: { items: { include: { mediaAsset: true }, orderBy: { sortOrder: 'asc' } } },
      });
      return row && { isPublished: row.isPublished, titleEn: row.titleEn, titleDv: row.titleDv, dto: galleryDto(row) };
    },
    publish: (id) => prisma.gallery.update({ where: { id }, data: publishData }),
  },
  reports: {
    permission: 'reports.manage',
    publishField: 'isPublished',
    find: async (id) => {
      const row = await prisma.report.findUnique({ where: { id } });
      return row && { isPublished: row.isPublished, titleEn: row.titleEn, titleDv: row.titleDv, dto: reportDto(row) };
    },
    publish: (id) => prisma.report.update({ where: { id }, data: publishData }),
  },
  sittings: {
    permission: 'sittings.manage',
    publishField: 'isPublic',
    find: async (id) => {
      const row = await prisma.sitting.findUnique({
        where: { id },
        include: {
          agendaItems: { include: { responsiblePerson: true }, orderBy: { sortOrder: 'asc' } },
          attendance: { include: { person: true } },
          presidingPerson: true,
          attachments: { orderBy: { sortOrder: 'asc' } },
        },
      });
      return row && { isPublished: row.isPublic, titleEn: row.titleEn, titleDv: row.titleDv, body: row.body, dto: sittingDto(row) };
    },
    publish: (id) => prisma.sitting.update({ where: { id }, data: { isPublic: true } }),
    requestedBody: async ({ body }) => (body === 'council' || body === 'wdc' ? body : undefined),
  },
  resolutions: {
    permission: 'resolutions.manage',
    publishField: 'isPublic',
    find: async (id) => {
      const row = await prisma.resolution.findUnique({
        where: { id },
        include: { updates: { orderBy: { date: 'desc' } }, sitting: { select: { body: true } } },
      });
      // A resolution follows its sitting; one without a sitting is the council's.
      return row && { isPublished: row.isPublic, titleEn: row.titleEn, titleDv: row.titleDv, body: row.sitting?.body ?? 'council', dto: resolutionDto(row) };
    },
    publish: (id) => prisma.resolution.update({ where: { id }, data: { isPublic: true } }),
    requestedBody: async ({ sittingId }) => {
      if (sittingId === undefined) return undefined;
      const id = uuidOrNull(sittingId);
      const sitting = id ? await prisma.sitting.findUnique({ where: { id }, select: { body: true } }) : null;
      return sitting?.body ?? 'council';
    },
  },
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function currentStatus(entityType: string, entityId: string, content: Content): Promise<string> {
  if (content.isPublished) return 'published';
  const state = await prisma.workflowState.findUnique({ where: { entityType_entityId: { entityType, entityId } } });
  return state?.status ?? 'draft';
}

function historyEntry(
  user: AuthedUser,
  entry: { entityType: string; entityId: string; action: string; fromStatus: string; toStatus: string; comment?: string; snapshot?: object },
) {
  const { snapshot, ...rest } = entry;
  return prisma.workflowAction.create({
    data: { ...rest, userId: user.id, username: user.username, snapshot: snapshot as Prisma.InputJsonValue | undefined },
  });
}

const canApprove = (user: AuthedUser, body?: GoverningBody) => !body || user.permissions.includes(`${body}.approve`);

/** Approvers may only act on their own body's records. */
function assertOwnBody(user: AuthedUser, body?: GoverningBody) {
  if (user.permissions.includes(PUBLISH_PERMISSION) && !canApprove(user, body)) {
    throw new ApiError(403, `Only a ${body === 'wdc' ? 'WDC' : 'Council'} approver can do that.`);
  }
}

/** Throws when this user may not change the item, and returns its state beforehand. */
async function openForChange(user: AuthedUser, entityType: string, id: string | null) {
  const type = WORKFLOW_TYPES[entityType];
  const before = id ? await type.find(id) : null;
  const fromStatus = id && before ? await currentStatus(entityType, id, before) : 'draft';
  assertOwnBody(user, before?.body);

  if (!user.permissions.includes(PUBLISH_PERMISSION)) {
    if (fromStatus === 'published') throw new ApiError(403, 'This is published. Only a reviewer can change or remove it.');
    if (fromStatus === 'submitted') throw new ApiError(409, 'This is waiting for review and cannot be changed.');
  }
  return { entityType, id, before, fromStatus };
}

async function recordChange(user: AuthedUser, target: Awaited<ReturnType<typeof openForChange>>, removed: boolean) {
  const { entityType, id, before, fromStatus } = target;
  if (!id || !before) return;

  const where = { entityType, entityId: id };
  if (removed) {
    await historyEntry(user, { ...where, action: 'delete', fromStatus, toStatus: 'deleted', snapshot: before.dto });
    await prisma.workflowState.deleteMany({ where });
    return;
  }

  const after = await WORKFLOW_TYPES[entityType].find(id);
  if (!after || (fromStatus !== 'published' && !after.isPublished)) return;
  const toStatus = after.isPublished ? 'published' : 'draft';
  const action = fromStatus === toStatus ? 'edit' : toStatus === 'published' ? 'publish' : 'unpublish';
  await historyEntry(user, { ...where, action, fromStatus, toStatus, snapshot: fromStatus === 'published' ? before.dto : undefined });
  await prisma.workflowState.deleteMany({ where });
}

function requireModule(user: AuthedUser, entityType: string) {
  if (!user.permissions.includes(WORKFLOW_TYPES[entityType].permission)) {
    throw new ApiError(403, 'You do not have permission to do that.');
  }
}

function onSuccess(res: Response, record: () => Promise<unknown>) {
  res.on('finish', () => {
    if (res.statusCode < 300) record().catch((error) => console.error('Workflow history failed', error));
  });
}

function uuidOrNull(value: unknown): string | null {
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value : null;
}

/**
 * Runs in front of a module's write routes. Users without the publish permission
 * may only work on drafts; changes to published content keep the old version.
 */
export function workflowGuard(entityType: string) {
  const type = WORKFLOW_TYPES[entityType];

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();

    const user = res.locals.user as AuthedUser;
    requireModule(user, entityType);

    const [, pathId, subPath] = req.path.split('/');
    const id = uuidOrNull(pathId);
    const target = await openForChange(user, entityType, id);
    if (req.body && typeof req.body === 'object') assertOwnBody(user, await type.requestedBody?.(req.body));

    if (!user.permissions.includes(PUBLISH_PERMISSION) && req.body && typeof req.body === 'object') {
      req.body[type.publishField] = false;
    }

    let createdId: string | undefined;
    const json = res.json.bind(res);
    res.json = (body) => {
      createdId = (body as { id?: string } | undefined)?.id;
      return json(body);
    };

    onSuccess(res, async () => {
      if (id) return recordChange(user, target, req.method === 'DELETE' && !subPath);
      if (createdId && (await type.find(createdId))?.isPublished) {
        await historyEntry(user, { entityType, entityId: createdId, action: 'publish', fromStatus: 'draft', toStatus: 'published' });
      }
    });
    next();
  };
}

/** The same rules for records that are part of a sitting or resolution. */
export function workflowChildGuard(
  entityType: string,
  parentKey: string,
  findParentId: (childId: string) => Promise<string | null | undefined>,
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();

    const user = res.locals.user as AuthedUser;
    requireModule(user, entityType);

    const childId = uuidOrNull(req.path.split('/')[1]);
    // An update can move a record, so check both where it is and where it is going.
    const parentIds = new Set(
      [childId && (await findParentId(childId)), uuidOrNull(req.body?.[parentKey])].filter((value): value is string => Boolean(value)),
    );
    const targets = await Promise.all([...parentIds].map((id) => openForChange(user, entityType, id)));

    onSuccess(res, () => Promise.all(targets.map((target) => recordChange(user, target, false))));
    next();
  };
}

export const workflowRouter = Router();

workflowRouter.get('/queue', requirePermission(PUBLISH_PERMISSION), async (_req, res) => {
  const user = res.locals.user as AuthedUser;
  const visibleTypes = Object.keys(WORKFLOW_TYPES).filter((key) => user.permissions.includes(WORKFLOW_TYPES[key].permission));
  const states = await prisma.workflowState.findMany({
    where: { status: 'submitted', entityType: { in: visibleTypes } },
    orderBy: { updatedAt: 'asc' },
  });
  const items = await Promise.all(
    states.map(async ({ entityType, entityId, updatedAt }) => {
      const content = await WORKFLOW_TYPES[entityType].find(entityId);
      if (!content || !canApprove(user, content.body)) return null;
      const submission = await prisma.workflowAction.findFirst({
        where: { entityType, entityId, action: 'submit' },
        orderBy: { createdAt: 'desc' },
      });
      return {
        entityType,
        entityId,
        titleEn: content.titleEn,
        titleDv: content.titleDv,
        submittedBy: submission?.username ?? '',
        submittedAt: updatedAt.toISOString(),
        comment: submission?.comment ?? '',
        content: content.dto,
      };
    }),
  );
  res.json(items.filter(Boolean));
});

async function loadTarget(req: Request, res: Response) {
  const entityType = String(req.params.type);
  const entityId = String(req.params.id);
  const type = Object.hasOwn(WORKFLOW_TYPES, entityType) ? WORKFLOW_TYPES[entityType] : null;
  if (!type || !UUID_PATTERN.test(entityId)) throw new ApiError(404, 'That content no longer exists.');
  const user = res.locals.user as AuthedUser;
  if (!user.permissions.includes(type.permission)) throw new ApiError(403, 'You do not have permission to do that.');
  const content = await type.find(entityId);
  if (!content) throw new ApiError(404, 'That content no longer exists.');
  return { entityType, entityId, type, content, user, status: await currentStatus(entityType, entityId, content) };
}

workflowRouter.get('/:type/:id', async (req, res) => {
  const { entityType, entityId, status } = await loadTarget(req, res);
  const history = await prisma.workflowAction.findMany({
    where: { entityType, entityId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, action: true, fromStatus: true, toStatus: true, comment: true, username: true, createdAt: true },
  });
  res.json({ status, history });
});

const TRANSITIONS: Record<string, { from: string[]; to: string; needsPublish: boolean }> = {
  submit: { from: ['draft', 'changes_requested'], to: 'submitted', needsPublish: false },
  'request-changes': { from: ['submitted'], to: 'changes_requested', needsPublish: true },
  approve: { from: ['submitted'], to: 'published', needsPublish: true },
};

workflowRouter.post('/:type/:id/:action', async (req, res) => {
  const action = String(req.params.action);
  const transition = Object.hasOwn(TRANSITIONS, action) ? TRANSITIONS[action] : null;
  if (!transition) throw new ApiError(404, 'Unknown workflow action.');

  const { entityType, entityId, type, content, user, status } = await loadTarget(req, res);
  if (transition.needsPublish && !user.permissions.includes(PUBLISH_PERMISSION)) {
    throw new ApiError(403, 'You do not have permission to do that.');
  }
  assertOwnBody(user, content.body);
  if (!transition.from.includes(status)) throw new ApiError(409, 'This content has already moved on. Reload and try again.');

  const comment = text(asObject(req.body), 'comment', { label: 'Comment', max: 2000, required: action === 'request-changes' });

  if (transition.to === 'published') {
    await type.publish(entityId);
    await prisma.workflowState.deleteMany({ where: { entityType, entityId } });
  } else {
    await prisma.workflowState.upsert({
      where: { entityType_entityId: { entityType, entityId } },
      create: { entityType, entityId, status: transition.to },
      update: { status: transition.to },
    });
  }
  await historyEntry(user, { entityType, entityId, action, fromStatus: status, toStatus: transition.to, comment });
  await audit(user, `workflow.${action}`, entityType, entityId);
  res.json({ status: transition.to });
});
