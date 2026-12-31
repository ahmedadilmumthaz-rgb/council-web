import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { prisma } from '../prisma';
import {
  milestoneDto,
  navItemDto,
  pageTextsDto,
  projectDto,
  publicationDto,
  announcementDto,
  siteSettingsDto,
  formSubmissionDto,
  formTemplateDto,
  registrationFormDto,
  roleDto,
  userDto,
  auditDto,
  personDto,
  orgUnitDto,
  termDto,
  appointmentDto,
  committeeDto,
  sittingDto,
  agendaItemDto,
  attendanceDto,
  resolutionDto,
  resolutionUpdateDto,
  newsArticleDto,
  socialLinkDto,
  documentDto,
  mediaAssetDto,
  reportDto,
  projectUpdateDto,
  eventDto,
  serviceDto,
  galleryDto,
  pageHeroDto,
} from '../serialize';
import { MAX_MEDIA_BYTES, detectMedia, mediaDisplayName, removeMediaFile, storeMediaFile } from '../media';
import {
  FONT_SLOTS,
  MAX_FONT_BYTES,
  detectFontFormat,
  fontDisplayName,
  isFontSlot,
  removeFontFile,
  storeFontFile,
  type FontSlotName,
} from '../fonts';
import {
  MAX_ATTACHMENT_BYTES,
  attachmentDisplayName,
  detectAttachment,
  removeAttachmentFile,
  storeAttachmentFile,
} from '../attachments';
import {
  MAX_LOGO_BYTES,
  MAX_SHARE_BYTES,
  detectLogoFormat,
  logoDisplayName,
  removeLogoFile,
  removeShareImageFile,
  storeLogoFile,
  storeShareImageFile,
} from '../branding';
import { MAX_PAGE_TEXT, PAGE_FIELDS, isPageName } from '../pages';
import {
  parseFormFields,
  parseDeadline,
  FORM_STATUSES,
  type FormStatusValue,
} from '../forms';
import {
  clearSessionCookie,
  hashPassword,
  loginRateLimit,
  requireAuth,
  requirePermission,
  requireSameOrigin,
  requireSuperAdmin,
  sessionUser,
  translationRateLimit,
  passwordResetRequestRateLimit,
  passwordResetSubmitRateLimit,
  setSessionCookie,
  verifyPassword,
  type AuthedUser,
} from '../auth';
import { audit } from '../audit';
import { env } from '../env';
import { isMailConfigured, sendMail } from '../mail';
import {
  generatePasswordResetToken,
  hashPasswordResetToken,
  passwordResetMessage,
  resetPasswordUrl,
} from '../password-reset';
import { organisationRouter } from './organisation';
import { backupRouter } from './backup';
import { islandStatsRouter } from './island-stats';
import { dashboardRouter } from './dashboard';
import { decryptSecret, encryptSecret } from '../secrets';
import {
  DEFAULT_TRANSLATION_MODELS,
  MAX_TRANSLATION_CHARS,
  TRANSLATION_LANGUAGES,
  TRANSLATION_PROVIDERS,
  TranslationError,
  translateText,
  type TranslationProvider,
} from '../translate';
import type { Prisma } from '../generated/prisma/client';
import { PUBLISH_PERMISSION, WORKFLOW_TYPES, workflowChildGuard, workflowGuard, workflowRouter } from '../workflow';
import {
  ApiError,
  amount,
  asObject,
  dateOnly,
  integer,
  oneOf,
  optionalNumber,
  tagList,
  text,
  type Body,
} from '../validation';

const PUBLICATION_CATEGORIES = ['law', 'regulation', 'guideline'] as const;
const PUBLICATION_STATUSES = ['in_force', 'amended', 'repealed', 'open_consultation', 'draft'] as const;
const ANNOUNCEMENT_TYPES = [
  'general',
  'announcement',
  'notices',
  'press_releases',
  'for_rent',
  'seeking_to_rent',
  'tournaments',
  'procurement_tender',
] as const;
const PROJECT_SECTORS = ['transport', 'energy', 'water', 'education', 'health', 'public_buildings', 'digital'] as const;
const PROJECT_STATUSES = ['on_track', 'delayed', 'completed', 'at_risk'] as const;
const MILESTONE_STATUSES = ['complete', 'in_progress', 'not_started', 'delayed'] as const;

const fontUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FONT_BYTES, files: 1 } }).single('font');
const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_LOGO_BYTES, files: 1 } }).single('logo');
const shareUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_SHARE_BYTES, files: 1 } }).single('image');
const attachmentUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 } }).single('file');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BRAND_TEXT = 200;
const MAX_URL = 500;

function uuidParam(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new ApiError(400, `${label} is not valid.`);
  }
  return value;
}

function optionalUuidParam(body: Body, key: string, label: string): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === '') return null;
  return uuidParam(value, label);
}

const projectInclude = { coverMedia: true };
const milestoneInclude = {
  images: {
    include: { mediaAsset: true },
    orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
  },
};

function publicationData(body: Body) {
  const publishedDate = dateOnly(body, 'publishedDate', 'Published date', { required: true });
  return {
    docNumber: text(body, 'docNumber', { label: 'Document number', max: 60 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    category: oneOf(body, 'category', PUBLICATION_CATEGORIES, 'Category'),
    status: oneOf(body, 'status', PUBLICATION_STATUSES, 'Status'),
    summaryEn: text(body, 'summaryEn', { label: 'Summary (English)', max: 2000 }),
    summaryDv: text(body, 'summaryDv', { label: 'Summary (Dhivehi)', max: 2000 }),
    bodyEn: text(body, 'bodyEn', { label: 'Body text (English)', max: 200_000 }),
    bodyDv: text(body, 'bodyDv', { label: 'Body text (Dhivehi)', max: 200_000 }),
    publishedDate: publishedDate ?? new Date(),
    effectiveDate: dateOnly(body, 'effectiveDate', 'Effective date'),
    tagsEn: tagList(body, 'tagsEn', 'English tags'),
    tagsDv: tagList(body, 'tagsDv', 'Dhivehi tags'),
  };
}

function announcementData(body: Body) {
  const publishedDate = dateOnly(body, 'publishedDate', 'Published date', { required: true });
  return {
    announcementNumber: text(body, 'announcementNumber', { label: 'Announcement number', max: 60 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    type: oneOf(body, 'type', ANNOUNCEMENT_TYPES, 'Type'),
    summaryEn: text(body, 'summaryEn', { label: 'Summary (English)', max: 2000 }),
    summaryDv: text(body, 'summaryDv', { label: 'Summary (Dhivehi)', max: 2000 }),
    bodyEn: text(body, 'bodyEn', { label: 'Body text (English)', max: 200_000 }),
    bodyDv: text(body, 'bodyDv', { label: 'Body text (Dhivehi)', max: 200_000 }),
    publishedDate: publishedDate ?? new Date(),
    deadline: dateOnly(body, 'deadline', 'Deadline'),
    registrationDeadline: dateOnly(body, 'registrationDeadline', 'Registration deadline'),
    tagsEn: tagList(body, 'tagsEn', 'English tags'),
    tagsDv: tagList(body, 'tagsDv', 'Dhivehi tags'),
  };
}

async function projectData(body: Body) {
  const awardDate = dateOnly(body, 'awardDate', 'Award date', { required: true });
  const coverMediaId = optionalUuidParam(body, 'coverMediaId', 'Cover image');
  if (coverMediaId) {
    const media = await prisma.mediaAsset.findUnique({ where: { id: coverMediaId }, select: { id: true, kind: true } });
    if (!media) throw new ApiError(400, 'Select a valid cover image.');
    if (media.kind !== 'image') throw new ApiError(400, 'Choose an image for the project cover.');
  }
  return {
    reference: text(body, 'reference', { label: 'Reference', max: 60 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    sector: oneOf(body, 'sector', PROJECT_SECTORS, 'Sector'),
    districtEn: text(body, 'districtEn', { label: 'District (English)', max: 160 }),
    districtDv: text(body, 'districtDv', { label: 'District (Dhivehi)', max: 160 }),
    contractorEn: text(body, 'contractorEn', { label: 'Contractor (English)', max: 160 }),
    contractorDv: text(body, 'contractorDv', { label: 'Contractor (Dhivehi)', max: 160 }),
    awardAmount: amount(body, 'awardAmount', 'Award amount'),
    awardDate: awardDate ?? new Date(),
    dueDate: dateOnly(body, 'dueDate', 'Due date'),
    progress: integer(body, 'progress', 'Progress', { min: 0, max: 100, fallback: 0 }),
    status: oneOf(body, 'status', PROJECT_STATUSES, 'Status'),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 20_000 }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 20_000 }),
    coverMediaId,
  };
}

function milestoneData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Milestone title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Milestone title (Dhivehi)', max: 300 }),
    status: oneOf(body, 'status', MILESTONE_STATUSES, 'Milestone status'),
    dueDate: dateOnly(body, 'dueDate', 'Due date'),
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

async function fullSettings() {
  const [row, nav, fonts, fontStyles, socialLinks] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { id: 'site' } }),
    prisma.navItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.siteFont.findMany(),
    prisma.fontStyle.findMany(),
    prisma.socialLink.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
  ]);
  return siteSettingsDto(row, nav, fonts, fontStyles, socialLinks);
}

const pubInclude = { attachments: { orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }] } };

export const adminRouter = Router();

const DUMMY_HASH = hashPassword('no-such-user');
const MIN_PASSWORD = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assertStrongPassword(password: string) {
  if (password.length < MIN_PASSWORD) throw new ApiError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  if (password.startsWith('change-me')) throw new ApiError(400, 'Choose a password that is not the example one.');
}

function optionalEmail(body: Body): string {
  const email = text(body, 'email', { label: 'Email', max: 160, required: false }).trim();
  if (email && !EMAIL_PATTERN.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  return email;
}

function resetBaseUrl(req: Request): string {
  if (env.appUrl) return env.appUrl;
  if (env.trustedOrigins.length > 0) return env.trustedOrigins[0];
  const host = req.get('host') ?? '';
  if (host && /^[a-z0-9.\-:[\]]+$/i.test(host)) return `${req.protocol}://${host}`;
  return 'http://localhost:3000';
}

adminRouter.post('/login', loginRateLimit, async (req, res) => {
  const body = asObject(req.body);
  const username = text(body, 'username', { label: 'Username', max: 80 });
  const password = typeof body.password === 'string' ? body.password : '';

  const user = await prisma.user.findUnique({
    where: { username },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });

  // Always hash once, so the response time does not reveal which usernames exist.
  const passwordMatches = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !user.isActive || !passwordMatches) {
    await audit(null, 'auth.login_failed', 'user', null, { username });
    res.status(401).json({ error: 'Incorrect username or password.' });
    return;
  }

  const now = new Date();
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
  setSessionCookie(res, user.id, user.passwordHash);
  await audit(
    {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      roleKey: user.role?.key ?? null,
      roleName: user.role?.name ?? null,
      permissions: [],
    },
    'auth.login',
    'user',
    user.id
  );
  res.json({ user: userDto({ ...user, lastLoginAt: now }) });
});

adminRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

adminRouter.get('/session', async (req, res) => {
  const session = await sessionUser(req);
  const user = session && (await prisma.user.findUnique({
    where: { id: session.id },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  }));
  if (!user) {
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user: userDto(user) });
});

// Staff password reset by email. Responses are deliberately generic so the
// endpoint cannot be used to discover which email addresses have accounts.
adminRouter.post('/forgot-password', requireSameOrigin, passwordResetRequestRateLimit, async (req, res) => {
  const body = asObject(req.body);
  const email = text(body, 'email', { label: 'Email', max: 160 }).trim();
  if (!EMAIL_PATTERN.test(email)) throw new ApiError(400, 'Enter a valid email address.');

  if (!isMailConfigured()) {
    console.error('[password-reset] Reset requested, but email delivery is not configured.');
    res.status(503).json({ error: 'Password reset email is not configured. Contact an administrator.' });
    return;
  }

  const generic = {
    ok: true,
    message: 'If an active staff account exists for that email, a password reset link has been sent.',
  };
  const users = await prisma.user.findMany({
    where: { isActive: true, email: { equals: email, mode: 'insensitive' } },
    select: { id: true, username: true, displayName: true, email: true },
  });
  const baseUrl = resetBaseUrl(req);
  const now = Date.now();

  for (const user of users) {
    const recipient = user.email.trim();
    if (!EMAIL_PATTERN.test(recipient)) continue;
    const rawToken = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(rawToken);
    const expiresAt = new Date(now + env.passwordResetTtlMinutes * 60 * 1000);

    try {
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
      ]);
      const message = passwordResetMessage({
        name: user.displayName,
        username: user.username,
        url: resetPasswordUrl(baseUrl, rawToken),
      });
      await sendMail({ to: recipient, ...message });
      await audit(null, 'auth.password_reset_requested', 'user', user.id, { username: user.username });
    } catch (error) {
      console.error('[password-reset] Could not send reset email:', error);
      await prisma.passwordResetToken.deleteMany({ where: { tokenHash } }).catch(() => undefined);
    }
  }

  res.json(generic);
});

adminRouter.post('/reset-password', requireSameOrigin, passwordResetSubmitRateLimit, async (req, res) => {
  const body = asObject(req.body);
  const token = text(body, 'token', { label: 'Reset token', max: 300 });
  const password = typeof body.password === 'string' ? body.password : '';
  assertStrongPassword(password);

  const tokenHash = hashPasswordResetToken(token);
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: true } });
  const now = new Date();
  if (!row || row.usedAt || row.expiresAt.getTime() <= now.getTime() || !row.user.isActive) {
    if (row && !row.usedAt && row.expiresAt.getTime() <= now.getTime()) {
      await prisma.passwordResetToken.delete({ where: { id: row.id } }).catch(() => undefined);
    }
    throw new ApiError(400, 'This password reset link is invalid or has expired. Request a new one.');
  }

  const passwordHash = hashPassword(password);
  const updated = await prisma.$transaction(async (tx) => {
    // Claim the token atomically so two concurrent requests cannot both reset.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return null;
    const user = await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.passwordResetToken.updateMany({
      where: { userId: row.userId, id: { not: row.id }, usedAt: null },
      data: { usedAt: now },
    });
    return user;
  });
  if (!updated) throw new ApiError(400, 'This password reset link is invalid or has expired. Request a new one.');

  clearSessionCookie(res);
  await audit(
    {
      id: updated.id,
      username: updated.username,
      displayName: updated.displayName,
      roleKey: null,
      roleName: null,
      permissions: [],
    },
    'auth.password_reset',
    'user',
    updated.id,
    { username: updated.username }
  );
  res.json({ ok: true, message: 'Your password has been reset. You can now sign in with your new password.' });
});

// Everything below requires a valid admin cookie from the same origin.
adminRouter.use(requireAuth, requireSameOrigin);

// Per-module permission gates. Each gate only matches its own path prefix, so
// ordering across the group is not significant.
adminRouter.use('/publications', requirePermission('publications.manage'));
adminRouter.use('/announcements', requirePermission('announcements.manage'));
adminRouter.use('/projects', requirePermission('projects.manage'));
adminRouter.use('/milestones', requirePermission('projects.manage'));
adminRouter.use('/milestone-images', requirePermission('projects.manage'));
adminRouter.use('/fonts', requirePermission('fonts.manage'));
adminRouter.use('/font', requirePermission('fonts.manage'));
adminRouter.use('/pages', requirePermission('pages.manage'));
adminRouter.use('/branding', requirePermission('branding.manage'));
adminRouter.use('/share-image', requirePermission('branding.manage'));
adminRouter.use('/logo', requirePermission('branding.manage'));
adminRouter.use('/nav', requirePermission('nav.manage'));
adminRouter.use('/form-templates', requirePermission('forms.manage'));
adminRouter.use('/forms', requirePermission('forms.manage'));

for (const type of Object.keys(WORKFLOW_TYPES)) {
  adminRouter.use(`/${type}`, workflowGuard(type));
}
adminRouter.use('/workflow', workflowRouter);
adminRouter.use('/organisation', organisationRouter);
adminRouter.use('/backup', backupRouter);
adminRouter.use('/island-stats', islandStatsRouter);
adminRouter.use('/dashboard', dashboardRouter);
adminRouter.use(
  '/agenda-items',
  workflowChildGuard('sittings', 'sittingId', async (id) => (await prisma.sittingAgendaItem.findUnique({ where: { id } }))?.sittingId),
);
adminRouter.use(
  '/attendance',
  workflowChildGuard('sittings', 'sittingId', async (id) => (await prisma.sittingAttendance.findUnique({ where: { id } }))?.sittingId),
);
adminRouter.use(
  '/resolution-updates',
  workflowChildGuard('resolutions', 'resolutionId', async (id) => (await prisma.resolutionUpdate.findUnique({ where: { id } }))?.resolutionId),
);

// Changing or deleting media can alter published pages, so authors may only add it.
adminRouter.use('/media/:id', requirePermission(PUBLISH_PERMISSION));

// ---------- Publications ----------
adminRouter.get('/publications', async (_req, res) => {
  const rows = await prisma.publication.findMany({ orderBy: { publishedDate: 'desc' }, include: pubInclude });
  res.json(rows.map(publicationDto));
});

adminRouter.post('/publications', async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.publication.create({ data: publicationData(body), include: pubInclude });
  res.status(201).json(publicationDto(row));
});

adminRouter.put('/publications/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Publication id');
  const body = asObject(req.body);
  const row = await prisma.publication.update({ where: { id }, data: publicationData(body), include: pubInclude });
  res.json(publicationDto(row));
});

adminRouter.delete('/publications/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Publication id');
  const existing = await prisma.publication.findUnique({ where: { id }, include: { attachments: true } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');
  await prisma.publication.delete({ where: { id } });
  for (const a of existing.attachments) await removeAttachmentFile(a.file);
  res.status(204).end();
});

function uploadError(error: unknown, label: string): ApiError {
  return error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
    ? new ApiError(413, `${label} must be 10 MB or smaller.`)
    : new ApiError(400, `${label} upload failed.`);
}

async function handleAttachmentUpload(req: Request, res: Response): Promise<void> {
  const publicationId = uuidParam(req.params.id, 'Publication id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectAttachment(req.file.buffer, req.file.originalname, req.file.mimetype);
  if (!kind) {
    throw new ApiError(400, 'Unsupported file type. Allowed: PDF, images (PNG/JPG/WEBP), TXT/CSV, Word, Excel, PowerPoint.');
  }
  const pub = await prisma.publication.findUnique({ where: { id: publicationId }, select: { id: true } });
  if (!pub) throw new ApiError(404, 'That publication no longer exists.');

  const fileName = await storeAttachmentFile(req.file.buffer, kind.ext);
  try {
    const last = await prisma.publicationAttachment.findFirst({
      where: { publicationId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    await prisma.publicationAttachment.create({
      data: {
        publicationId,
        name: attachmentDisplayName(req.file.originalname),
        file: fileName,
        mimeType: kind.mime,
        size: req.file.size,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  } catch (error) {
    await removeAttachmentFile(fileName);
    throw error;
  }

  const updated = await prisma.publication.findUnique({ where: { id: publicationId }, include: pubInclude });
  if (!updated) throw new ApiError(404, 'That publication no longer exists.');
  res.status(201).json(publicationDto(updated));
}

adminRouter.post('/publications/:id/attachments', (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Attachment must be 10 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Attachment upload failed.'));
      return;
    }
    void handleAttachmentUpload(req, res).catch(next);
  });
});

adminRouter.delete('/publications/:id/attachments/:attachmentId', async (req, res) => {
  const publicationId = uuidParam(req.params.id, 'Publication id');
  const attachmentId = uuidParam(req.params.attachmentId, 'Attachment id');
  const row = await prisma.publicationAttachment.findUnique({ where: { id: attachmentId } });
  if (!row || row.publicationId !== publicationId) throw new ApiError(404, 'That attachment no longer exists.');
  await prisma.publicationAttachment.delete({ where: { id: attachmentId } });
  await removeAttachmentFile(row.file);
  const updated = await prisma.publication.findUnique({ where: { id: publicationId }, include: pubInclude });
  if (!updated) throw new ApiError(404, 'That publication no longer exists.');
  res.json(publicationDto(updated));
});

// ---------- Announcements ----------
const annInclude = { attachments: { orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }] } };

adminRouter.get('/announcements', async (_req, res) => {
  const rows = await prisma.announcement.findMany({ orderBy: { publishedDate: 'desc' }, include: annInclude });
  res.json(rows.map(announcementDto));
});

adminRouter.post('/announcements', async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.announcement.create({ data: announcementData(body), include: annInclude });
  res.status(201).json(announcementDto(row));
});

adminRouter.put('/announcements/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Announcement id');
  const body = asObject(req.body);
  const row = await prisma.announcement.update({ where: { id }, data: announcementData(body), include: annInclude });
  res.json(announcementDto(row));
});

adminRouter.delete('/announcements/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Announcement id');
  const existing = await prisma.announcement.findUnique({ where: { id }, include: { attachments: true } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');
  await prisma.announcement.delete({ where: { id } });
  for (const a of existing.attachments) await removeAttachmentFile(a.file);
  res.status(204).end();
});

async function handleAnnouncementAttachmentUpload(req: Request, res: Response): Promise<void> {
  const announcementId = uuidParam(req.params.id, 'Announcement id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectAttachment(req.file.buffer, req.file.originalname, req.file.mimetype);
  if (!kind) {
    throw new ApiError(400, 'Unsupported file type. Allowed: PDF, images (PNG/JPG/WEBP), TXT/CSV, Word, Excel, PowerPoint.');
  }
  const ann = await prisma.announcement.findUnique({ where: { id: announcementId }, select: { id: true } });
  if (!ann) throw new ApiError(404, 'That announcement no longer exists.');

  const fileName = await storeAttachmentFile(req.file.buffer, kind.ext);
  try {
    const last = await prisma.announcementAttachment.findFirst({
      where: { announcementId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    await prisma.announcementAttachment.create({
      data: {
        announcementId,
        name: attachmentDisplayName(req.file.originalname),
        file: fileName,
        mimeType: kind.mime,
        size: req.file.size,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  } catch (error) {
    await removeAttachmentFile(fileName);
    throw error;
  }

  const updated = await prisma.announcement.findUnique({ where: { id: announcementId }, include: annInclude });
  if (!updated) throw new ApiError(404, 'That announcement no longer exists.');
  res.status(201).json(announcementDto(updated));
}

adminRouter.post('/announcements/:id/attachments', (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Attachment must be 10 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Attachment upload failed.'));
      return;
    }
    void handleAnnouncementAttachmentUpload(req, res).catch(next);
  });
});

adminRouter.delete('/announcements/:id/attachments/:attachmentId', async (req, res) => {
  const announcementId = uuidParam(req.params.id, 'Announcement id');
  const attachmentId = uuidParam(req.params.attachmentId, 'Attachment id');
  const row = await prisma.announcementAttachment.findUnique({ where: { id: attachmentId } });
  if (!row || row.announcementId !== announcementId) throw new ApiError(404, 'That attachment no longer exists.');
  await prisma.announcementAttachment.delete({ where: { id: attachmentId } });
  await removeAttachmentFile(row.file);
  const updated = await prisma.announcement.findUnique({ where: { id: announcementId }, include: annInclude });
  if (!updated) throw new ApiError(404, 'That announcement no longer exists.');
  res.json(announcementDto(updated));
});

// ---------- Projects / milestones ----------
adminRouter.get('/projects', async (_req, res) => {
  const rows = await prisma.project.findMany({ orderBy: { awardDate: 'desc' }, include: projectInclude });
  res.json(rows.map(projectDto));
});
adminRouter.post('/projects', async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.project.create({ data: await projectData(body), include: projectInclude });
  res.status(201).json(projectDto(row));
});
adminRouter.put('/projects/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Project id');
  const body = asObject(req.body);
  const row = await prisma.project.update({ where: { id }, data: await projectData(body), include: projectInclude });
  res.json(projectDto(row));
});
adminRouter.delete('/projects/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Project id');
  await prisma.project.delete({ where: { id } });
  res.status(204).end();
});
adminRouter.post('/projects/:projectId/milestones', async (req, res) => {
  const projectId = uuidParam(req.params.projectId, 'Project id');
  const body = asObject(req.body);
  const row = await prisma.milestone.create({
    data: { projectId, ...milestoneData(body) },
    include: milestoneInclude,
  });
  res.status(201).json(milestoneDto(row));
});
adminRouter.put('/milestones/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Milestone id');
  const body = asObject(req.body);
  const row = await prisma.milestone.update({ where: { id }, data: milestoneData(body), include: milestoneInclude });
  res.json(milestoneDto(row));
});
adminRouter.delete('/milestones/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Milestone id');
  await prisma.milestone.delete({ where: { id } });
  res.status(204).end();
});

// Milestone photos live in the shared media library and are linked per milestone.
adminRouter.post('/milestones/:id/images', async (req, res) => {
  const milestoneId = uuidParam(req.params.id, 'Milestone id');
  const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId }, select: { id: true } });
  if (!milestone) throw new ApiError(404, 'That milestone no longer exists.');
  const body = asObject(req.body);
  const mediaAssetId = uuidParam(body.mediaAssetId, 'Image');
  const media = await prisma.mediaAsset.findUnique({ where: { id: mediaAssetId }, select: { id: true, kind: true } });
  if (!media) throw new ApiError(400, 'Select an image from the media library.');
  if (media.kind !== 'image') throw new ApiError(400, 'Only image files can be added to a milestone.');
  const existing = await prisma.milestoneImage.findUnique({
    where: { milestoneId_mediaAssetId: { milestoneId, mediaAssetId } },
  });
  if (existing) throw new ApiError(409, 'That image is already attached to this milestone.');
  const last = await prisma.milestoneImage.findFirst({
    where: { milestoneId },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  const sortOrder =
    body.sortOrder !== undefined
      ? integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 })
      : (last?.sortOrder ?? 0) + 1;
  const image = await prisma.milestoneImage.create({
    data: {
      milestoneId,
      mediaAssetId,
      captionEn: text(body, 'captionEn', { label: 'Caption (English)', max: 300, required: false }),
      captionDv: text(body, 'captionDv', { label: 'Caption (Dhivehi)', max: 300, required: false }),
      altText: text(body, 'altText', { label: 'Alt text', max: 300, required: false }),
      sortOrder,
    },
  });
  await audit(res.locals.user, 'milestone_image.create', 'milestone', milestoneId, {
    mediaAssetId,
    imageId: image.id,
  });
  const row = await prisma.milestone.findUnique({ where: { id: milestoneId }, include: milestoneInclude });
  res.status(201).json(milestoneDto(row!));
});

adminRouter.put('/milestone-images/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Milestone image id');
  const existing = await prisma.milestoneImage.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That milestone image no longer exists.');
  const body = asObject(req.body);
  const row = await prisma.milestoneImage.update({
    where: { id },
    data: {
      ...(body.captionEn !== undefined
        ? { captionEn: text(body, 'captionEn', { label: 'Caption (English)', max: 300, required: false }) }
        : {}),
      ...(body.captionDv !== undefined
        ? { captionDv: text(body, 'captionDv', { label: 'Caption (Dhivehi)', max: 300, required: false }) }
        : {}),
      ...(body.altText !== undefined
        ? { altText: text(body, 'altText', { label: 'Alt text', max: 300, required: false }) }
        : {}),
      ...(body.sortOrder !== undefined
        ? { sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }) }
        : {}),
    },
  });
  await audit(res.locals.user, 'milestone_image.update', 'milestone', row.milestoneId, { imageId: id });
  const milestone = await prisma.milestone.findUnique({
    where: { id: row.milestoneId },
    include: milestoneInclude,
  });
  res.json(milestoneDto(milestone!));
});

adminRouter.delete('/milestone-images/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Milestone image id');
  const existing = await prisma.milestoneImage.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That milestone image no longer exists.');
  await prisma.milestoneImage.delete({ where: { id } });
  await audit(res.locals.user, 'milestone_image.delete', 'milestone', existing.milestoneId, { imageId: id });
  res.status(204).end();
});

// ---------- Brand fonts (per slot) ----------
function slotParam(raw: unknown): FontSlotName {
  if (typeof raw !== 'string' || !isFontSlot(raw)) {
    throw new ApiError(400, `Font slot must be one of: ${FONT_SLOTS.join(', ')}.`);
  }
  return raw;
}

async function handleSlotFontUpload(req: Request, res: Response): Promise<void> {
  const slot = slotParam(req.params.slot);
  if (!req.file) throw new ApiError(400, 'Choose a font file to upload.');
  const format = detectFontFormat(req.file.buffer);
  if (!format) throw new ApiError(400, 'That file is not a valid WOFF2, WOFF, TTF or OTF font.');

  const previous = await prisma.siteFont.findUnique({ where: { slot } });
  const fileName = await storeFontFile(req.file.buffer, format, slot);

  try {
    await prisma.siteFont.upsert({
      where: { slot },
      create: { slot, name: fontDisplayName(req.file.originalname), file: fileName, format: format.cssFormat },
      update: { name: fontDisplayName(req.file.originalname), file: fileName, format: format.cssFormat },
    });

    // Keep legacy dhivehi columns in sync for compatibility.
    if (slot === 'dhivehi') {
      await prisma.siteSetting.upsert({
        where: { id: 'site' },
        create: { id: 'site', dhivehiFontName: fontDisplayName(req.file.originalname), dhivehiFontFile: fileName, dhivehiFontFormat: format.cssFormat },
        update: { dhivehiFontName: fontDisplayName(req.file.originalname), dhivehiFontFile: fileName, dhivehiFontFormat: format.cssFormat },
      });
    }
  } catch (error) {
    await removeFontFile(fileName);
    throw error;
  }

  if (previous?.file && previous.file !== fileName) await removeFontFile(previous.file);
  res.status(201).json(await fullSettings());
}

adminRouter.post('/fonts/:slot', (req, res, next) => {
  fontUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Font file must be 5 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Font upload failed. Use a WOFF2, WOFF, TTF or OTF file.'));
      return;
    }
    void handleSlotFontUpload(req, res).catch(next);
  });
});

adminRouter.delete('/fonts/:slot', async (req, res) => {
  const slot = slotParam(req.params.slot);
  const previous = await prisma.siteFont.findUnique({ where: { slot } });
  if (previous) {
    await prisma.siteFont.delete({ where: { slot } });
    if (slot === 'dhivehi') {
      await prisma.siteSetting.updateMany({
        where: { id: 'site' },
        data: { dhivehiFontName: null, dhivehiFontFile: null, dhivehiFontFormat: null },
      });
    }
    await removeFontFile(previous.file);
  } else if (slot === 'dhivehi') {
    // Legacy-only dhivehi font
    const legacy = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
    if (legacy?.dhivehiFontFile) {
      await prisma.siteSetting.update({ where: { id: 'site' }, data: { dhivehiFontName: null, dhivehiFontFile: null, dhivehiFontFormat: null } });
      await removeFontFile(legacy.dhivehiFontFile);
    }
  }
  // Restoring a role to its default face also resets its size/line-spacing
  // override so the typography is genuinely back to the built-in design.
  await prisma.fontStyle.deleteMany({ where: { slot } });
  res.json(await fullSettings());
});

/** Saves type-size and line-height overrides for one brand-font slot. */
adminRouter.put('/fonts/:slot/style', async (req, res) => {
  const slot = slotParam(req.params.slot);
  const body = asObject(req.body);
  const sizePercent = integer(body, 'sizePercent', 'Font size', { min: 70, max: 160, fallback: 100 });
  const lineHeight = optionalNumber(body, 'lineHeight', 'Line height', { min: 0.8, max: 2.5 });

  if (sizePercent === 100 && lineHeight === null) {
    await prisma.fontStyle.deleteMany({ where: { slot } });
  } else {
    await prisma.fontStyle.upsert({
      where: { slot },
      create: { slot, sizePercent, lineHeight },
      update: { sizePercent, lineHeight },
    });
  }
  res.json(await fullSettings());
});

// Legacy global dhivehi font endpoints (kept working)
async function handleLegacyFontUpload(req: Request, res: Response): Promise<void> {
  (req.params as Record<string, string>).slot = 'dhivehi';
  return handleSlotFontUpload(req, res);
}
adminRouter.post('/font', (req, res, next) => {
  fontUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Font file must be 5 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Font upload failed. Use a WOFF2, WOFF, TTF or OTF file.'));
      return;
    }
    void handleLegacyFontUpload(req, res).catch(next);
  });
});
adminRouter.delete('/font', async (_req, res) => {
  const previous = await prisma.siteFont.findUnique({ where: { slot: 'dhivehi' } });
  if (previous) {
    await prisma.siteFont.delete({ where: { slot: 'dhivehi' } });
    await prisma.siteSetting.updateMany({ where: { id: 'site' }, data: { dhivehiFontName: null, dhivehiFontFile: null, dhivehiFontFormat: null } });
    await removeFontFile(previous.file);
  } else {
    const legacy = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
    if (legacy?.dhivehiFontFile) {
      await prisma.siteSetting.update({ where: { id: 'site' }, data: { dhivehiFontName: null, dhivehiFontFile: null, dhivehiFontFormat: null } });
      await removeFontFile(legacy.dhivehiFontFile);
    }
  }
  await prisma.fontStyle.deleteMany({ where: { slot: 'dhivehi' } });
  res.json(await fullSettings());
});

// ---------- Page content ----------
function pageParam(raw: string): 'home' | 'about' {
  if (!isPageName(raw)) throw new ApiError(400, 'Page must be "home" or "about".');
  return raw;
}

function pageText(raw: unknown, key: string): string {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') throw new ApiError(400, `The value for "${key}" must be text.`);
  const value = raw.trim();
  if (value.length > MAX_PAGE_TEXT) throw new ApiError(400, `"${key}" must be ${MAX_PAGE_TEXT} characters or fewer.`);
  return value;
}

function pageValues(raw: unknown, page: 'home' | 'about') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(400, 'Expected a "values" object with page text.');
  }
  const allowed = PAGE_FIELDS[page];
  const entries: { key: string; en: string; dv: string }[] = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowed.includes(key)) throw new ApiError(400, `Unknown field "${key}" for the ${page} page.`);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new ApiError(400, `The value for "${key}" must have English and Dhivehi text.`);
    }
    const fields = value as Record<string, unknown>;
    entries.push({ key, en: pageText(fields.en, key), dv: pageText(fields.dv, key) });
  }
  return entries;
}

async function allPageTexts() {
  const rows = await prisma.pageText.findMany({ orderBy: [{ page: 'asc' }, { key: 'asc' }] });
  return pageTextsDto(rows);
}

adminRouter.put('/pages/:page', async (req, res) => {
  const page = pageParam(req.params.page);
  const body = asObject(req.body);
  const entries = pageValues(body.values, page);
  await prisma.$transaction(
    entries.map(({ key, en, dv }) =>
      en.length === 0 && dv.length === 0
        ? prisma.pageText.deleteMany({ where: { page, key } })
        : prisma.pageText.upsert({
            where: { page_key: { page, key } },
            create: { page, key, valueEn: en, valueDv: dv },
            update: { valueEn: en, valueDv: dv },
          })
    )
  );
  res.json(await allPageTexts());
});

adminRouter.delete('/pages/:page', async (req, res) => {
  const page = pageParam(req.params.page);
  await prisma.pageText.deleteMany({ where: { page } });
  res.json(await allPageTexts());
});

// ---------- Branding / logo / nav ----------
function optText(raw: unknown, label: string, max = MAX_BRAND_TEXT): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw new ApiError(400, `${label} must be text.`);
  const value = raw.trim();
  if (value.length > max) throw new ApiError(400, `${label} must be ${max} characters or fewer.`);
  return value.length === 0 ? null : value;
}

function optEmail(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw new ApiError(400, 'Email must be text.');
  const value = raw.trim();
  if (value.length === 0) return null;
  if (value.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new ApiError(400, 'Enter a valid email address.');
  }
  return value;
}

function optColor(raw: unknown, label: string): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw new ApiError(400, `${label} must be text.`);
  const value = raw.trim();
  if (value.length === 0) return null;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (!match) throw new ApiError(400, `${label} must be a hex color such as #1e3a8a.`);
  const hex = match[1].length === 3 ? match[1].replace(/./g, (char) => char + char) : match[1];
  return `#${hex.toLowerCase()}`;
}

const SHARE_LANGUAGES = ['dv', 'en'] as const;

function brandingData(body: Body) {
  return {
    siteNameEn: optText(body.siteNameEn, 'Site name (English)'),
    siteNameDv: optText(body.siteNameDv, 'Site name (Dhivehi)'),
    taglineEn: optText(body.taglineEn, 'Tagline (English)'),
    taglineDv: optText(body.taglineDv, 'Tagline (Dhivehi)'),
    officeNameEn: optText(body.officeNameEn, 'Office name (English)'),
    officeNameDv: optText(body.officeNameDv, 'Office name (Dhivehi)'),
    addressEn: optText(body.addressEn, 'Address (English)'),
    addressDv: optText(body.addressDv, 'Address (Dhivehi)'),
    email: optEmail(body.email),
    phone: optText(body.phone, 'Contact number', 80),
    hotline: optText(body.hotline, 'Hotline', 80),
    hoursEn: optText(body.hoursEn, 'Hours (English)'),
    hoursDv: optText(body.hoursDv, 'Hours (Dhivehi)'),
    footerBlurbEn: optText(body.footerBlurbEn, 'Footer text (English)', 500),
    footerBlurbDv: optText(body.footerBlurbDv, 'Footer text (Dhivehi)', 500),
    primaryColor: optColor(body.primaryColor, 'Primary color'),
    secondaryColor: optColor(body.secondaryColor, 'Secondary color'),
    shareLanguage: body.shareLanguage === undefined ? 'dv' : oneOf(body, 'shareLanguage', SHARE_LANGUAGES, 'Link sharing language'),
  };
}

adminRouter.put('/branding', async (req, res) => {
  const body = asObject(req.body);
  const data = brandingData(body);
  await prisma.siteSetting.upsert({ where: { id: 'site' }, create: { id: 'site', ...data }, update: data });
  res.json(await fullSettings());
});

async function handleLogoUpload(req: Request, res: Response): Promise<void> {
  if (!req.file) throw new ApiError(400, 'Choose a logo image to upload.');
  const format = detectLogoFormat(req.file.buffer);
  if (!format) throw new ApiError(400, 'That file is not a valid PNG, JPG, WEBP or SVG image.');
  const previous = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
  const fileName = await storeLogoFile(req.file.buffer, format);
  try {
    await prisma.siteSetting.upsert({
      where: { id: 'site' },
      create: { id: 'site', logoName: logoDisplayName(req.file.originalname), logoFile: fileName },
      update: { logoName: logoDisplayName(req.file.originalname), logoFile: fileName },
    });
  } catch (error) {
    await removeLogoFile(fileName);
    throw error;
  }
  if (previous?.logoFile && previous.logoFile !== fileName) await removeLogoFile(previous.logoFile);
  res.status(201).json(await fullSettings());
}

adminRouter.post('/logo', (req, res, next) => {
  logoUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Logo image must be 2 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Logo upload failed. Use a PNG, JPG, WEBP or SVG image.'));
      return;
    }
    void handleLogoUpload(req, res).catch(next);
  });
});

adminRouter.delete('/logo', async (_req, res) => {
  const previous = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
  if (previous?.logoFile) {
    await prisma.siteSetting.update({ where: { id: 'site' }, data: { logoName: null, logoFile: null } });
    await removeLogoFile(previous.logoFile);
  }
  res.json(await fullSettings());
});

async function handleShareImageUpload(req: Request, res: Response): Promise<void> {
  if (!req.file) throw new ApiError(400, 'Choose an image to upload.');
  const format = detectLogoFormat(req.file.buffer);
  if (!format || format.ext === 'svg') {
    throw new ApiError(400, 'That file is not a valid PNG, JPG or WEBP image.');
  }
  const previous = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
  const fileName = await storeShareImageFile(req.file.buffer, format);
  try {
    await prisma.siteSetting.upsert({
      where: { id: 'site' },
      create: { id: 'site', shareImageName: logoDisplayName(req.file.originalname), shareImageFile: fileName },
      update: { shareImageName: logoDisplayName(req.file.originalname), shareImageFile: fileName },
    });
  } catch (error) {
    await removeShareImageFile(fileName);
    throw error;
  }
  if (previous?.shareImageFile && previous.shareImageFile !== fileName) {
    await removeShareImageFile(previous.shareImageFile);
  }
  res.status(201).json(await fullSettings());
}

adminRouter.post('/share-image', (req, res, next) => {
  shareUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Share image must be 5 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Share image upload failed. Use a PNG, JPG or WEBP image.'));
      return;
    }
    void handleShareImageUpload(req, res).catch(next);
  });
});

adminRouter.delete('/share-image', async (_req, res) => {
  const previous = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
  if (previous?.shareImageFile) {
    await prisma.siteSetting.update({
      where: { id: 'site' },
      data: { shareImageName: null, shareImageFile: null },
    });
    await removeShareImageFile(previous.shareImageFile);
  }
  res.json(await fullSettings());
});

function navHref(raw: unknown): string {
  const value = text(asObject({ href: raw }), 'href', { label: 'Link URL', max: MAX_URL });
  const isInternal = value.startsWith('#') || value.startsWith('/');
  if (!isInternal) {
    try {
      const parsed = new URL(value);
      if (!(parsed.protocol === 'http:' || parsed.protocol === 'https:')) throw new Error('bad');
    } catch {
      throw new ApiError(400, 'Link URL must be an internal path (#/...) or an http(s) URL.');
    }
  }
  return value;
}

function navData(body: Body) {
  const isGroup = typeof body.isGroup === 'boolean' ? body.isGroup : false;
  const href = isGroup ? '' : navHref(body.href);
  const external = /^https?:\/\//i.test(href);
  const parentId =
    body.parentId === undefined || body.parentId === null || body.parentId === ''
      ? null
      : uuidParam(body.parentId, 'Parent item id');
  return {
    labelEn: text(body, 'labelEn', { label: 'Label (English)', max: 80 }),
    labelDv: text(body, 'labelDv', { label: 'Label (Dhivehi)', max: 80 }),
    href,
    external,
    isGroup,
    parentId,
    visible: typeof body.visible === 'boolean' ? body.visible : true,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

adminRouter.get('/nav', async (_req, res) => {
  const rows = await prisma.navItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  res.json(rows.map(navItemDto));
});
/** Menus are one level deep: only links can sit inside a group. */
async function assertNavParent(data: ReturnType<typeof navData>) {
  if (!data.parentId) return;
  const parent = await prisma.navItem.findUnique({ where: { id: data.parentId } });
  if (data.isGroup || !parent?.isGroup) throw new ApiError(400, 'Only links can be placed inside a group.');
}

adminRouter.put('/nav/order', async (req, res) => {
  const { ids } = asObject(req.body);
  if (!Array.isArray(ids) || ids.length > 200) throw new ApiError(400, 'Expected a list of menu item ids.');
  await prisma.$transaction(
    ids.map((id, index) => prisma.navItem.update({ where: { id: uuidParam(id, 'Navigation item id') }, data: { sortOrder: (index + 1) * 10 } })),
  );
  res.status(204).end();
});

adminRouter.post('/nav', async (req, res) => {
  const data = navData(asObject(req.body));
  await assertNavParent(data);
  const row = await prisma.navItem.create({ data });
  res.status(201).json(navItemDto(row));
});
adminRouter.put('/nav/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Navigation item id');
  const data = navData(asObject(req.body));
  await assertNavParent(data);
  if (!data.isGroup && (await prisma.navItem.count({ where: { parentId: id } }))) {
    throw new ApiError(400, 'Move the links out of this group first.');
  }
  const row = await prisma.navItem.update({ where: { id }, data });
  res.json(navItemDto(row));
});
adminRouter.delete('/nav/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Navigation item id');
  await prisma.$transaction([
    prisma.navItem.updateMany({ where: { parentId: id }, data: { parentId: null } }),
    prisma.navItem.delete({ where: { id } }),
  ]);
  res.status(204).end();
});

// ---------- Form templates ----------
function templateData(body: Body) {
  return {
    name: text(body, 'name', { label: 'Template name', max: 160 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 2000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 2000, required: false }),
    fields: parseFormFields(body.fields) as unknown as Prisma.InputJsonValue,
  };
}

adminRouter.get('/form-templates', async (_req, res) => {
  const rows = await prisma.formTemplate.findMany({ orderBy: { updatedAt: 'desc' } });
  res.json(rows.map(formTemplateDto));
});
adminRouter.post('/form-templates', async (req, res) => {
  const row = await prisma.formTemplate.create({ data: templateData(asObject(req.body)) });
  res.status(201).json(formTemplateDto(row));
});
adminRouter.put('/form-templates/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Template id');
  const row = await prisma.formTemplate.update({ where: { id }, data: templateData(asObject(req.body)) });
  res.json(formTemplateDto(row));
});
adminRouter.delete('/form-templates/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Template id');
  await prisma.formTemplate.delete({ where: { id } });
  res.status(204).end();
});

// ---------- Registration forms ----------
function formData(body: Body) {
  const publicationIdRaw = body.publicationId;
  const templateIdRaw = body.templateId;
  const publicationId =
    publicationIdRaw === undefined || publicationIdRaw === null || publicationIdRaw === ''
      ? null
      : uuidParam(publicationIdRaw, 'Publication id');
  const templateId =
    templateIdRaw === undefined || templateIdRaw === null || templateIdRaw === ''
      ? null
      : uuidParam(templateIdRaw, 'Template id');
  const status = oneOf(body, 'status', FORM_STATUSES, 'Form status') as FormStatusValue;
  return {
    publicationId,
    templateId,
    titleEn: text(body, 'titleEn', { label: 'Form title (English)', max: 240 }),
    titleDv: text(body, 'titleDv', { label: 'Form title (Dhivehi)', max: 240 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    status,
    deadline: parseDeadline(body.deadline),
    fields: parseFormFields(body.fields) as unknown as Prisma.InputJsonValue,
  };
}

const formInclude = { _count: { select: { submissions: true } } } as const;

adminRouter.get('/forms', async (_req, res) => {
  const rows = await prisma.registrationForm.findMany({ orderBy: { updatedAt: 'desc' }, include: formInclude });
  res.json(rows.map((row) => registrationFormDto(row, { includeClosed: true })));
});
adminRouter.post('/forms', async (req, res) => {
  const body = asObject(req.body);
  const data = formData(body);
  if (data.publicationId) {
    const exists = await prisma.publication.findUnique({ where: { id: data.publicationId }, select: { id: true } });
    if (!exists) throw new ApiError(400, 'Selected publication was not found.');
  }
  if (data.templateId) {
    const exists = await prisma.formTemplate.findUnique({ where: { id: data.templateId }, select: { id: true } });
    if (!exists) throw new ApiError(400, 'Selected template was not found.');
  }
  const row = await prisma.registrationForm.create({ data, include: formInclude });
  res.status(201).json(registrationFormDto(row, { includeClosed: true }));
});
adminRouter.put('/forms/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Form id');
  const body = asObject(req.body);
  const data = formData(body);
  if (data.publicationId) {
    const exists = await prisma.publication.findUnique({ where: { id: data.publicationId }, select: { id: true } });
    if (!exists) throw new ApiError(400, 'Selected publication was not found.');
  }
  if (data.templateId) {
    const exists = await prisma.formTemplate.findUnique({ where: { id: data.templateId }, select: { id: true } });
    if (!exists) throw new ApiError(400, 'Selected template was not found.');
  }
  const row = await prisma.registrationForm.update({ where: { id }, data, include: formInclude });
  res.json(registrationFormDto(row, { includeClosed: true }));
});
adminRouter.delete('/forms/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Form id');
  await prisma.registrationForm.delete({ where: { id } });
  res.status(204).end();
});

adminRouter.get('/forms/:id/submissions', async (req, res) => {
  const id = uuidParam(req.params.id, 'Form id');
  const form = await prisma.registrationForm.findUnique({ where: { id }, select: { id: true } });
  if (!form) throw new ApiError(404, 'Form not found.');
  const rows = await prisma.formSubmission.findMany({ where: { formId: id }, orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formSubmissionDto));
});
adminRouter.delete('/forms/:id/submissions/:submissionId', async (req, res) => {
  const id = uuidParam(req.params.id, 'Form id');
  const submissionId = uuidParam(req.params.submissionId, 'Submission id');
  const row = await prisma.formSubmission.findFirst({ where: { id: submissionId, formId: id }, select: { id: true } });
  if (!row) throw new ApiError(404, 'Submission not found.');
  await prisma.formSubmission.delete({ where: { id: submissionId } });
  res.status(204).end();
});

// ---------- Users & roles ----------
const userInclude = { role: { include: { permissions: { include: { permission: true } } } } } as const;

function userUsername(body: Body): string {
  const username = text(body, 'username', { label: 'Username', max: 80 });
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    throw new ApiError(400, 'Username may only contain letters, numbers, dots, dashes and underscores.');
  }
  return username;
}

async function resolveRoleId(body: Body): Promise<string> {
  const roleKey = text(body, 'roleKey', { label: 'Role', max: 40 });
  const role = await prisma.role.findUnique({ where: { key: roleKey } });
  if (!role) throw new ApiError(400, 'Select a valid role.');
  return role.id;
}

adminRouter.get('/users', requirePermission('users.manage'), async (_req, res) => {
  const rows = await prisma.user.findMany({ orderBy: { createdAt: 'asc' }, include: userInclude });
  res.json(rows.map(userDto));
});

adminRouter.post('/users', requirePermission('users.manage'), async (req, res) => {
  const body = asObject(req.body);
  const username = userUsername(body);
  const password = typeof body.password === 'string' ? body.password : '';
  assertStrongPassword(password);
  const roleId = await resolveRoleId(body);
  const displayName = text(body, 'displayName', { label: 'Display name', max: 120, required: false });
  const email = optionalEmail(body);

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) throw new ApiError(409, 'That username already exists.');

  const row = await prisma.user.create({
    data: { username, passwordHash: hashPassword(password), displayName, email, roleId, isActive: true },
    include: userInclude,
  });
  await audit(res.locals.user, 'user.create', 'user', row.id, { username });
  res.status(201).json(userDto(row));
});

adminRouter.put('/users/:id', requirePermission('users.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'User id');
  const body = asObject(req.body);
  const username = userUsername(body);
  const roleId = await resolveRoleId(body);
  const displayName = text(body, 'displayName', { label: 'Display name', max: 120, required: false });
  const email = optionalEmail(body);
  const isActive = typeof body.isActive === 'boolean' ? body.isActive : true;
  const password = typeof body.password === 'string' && body.password.length > 0 ? body.password : null;

  const existing = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!existing) throw new ApiError(404, 'That user no longer exists.');

  const current = res.locals.user as AuthedUser;
  if (id === current.id && !isActive) throw new ApiError(400, 'You cannot deactivate your own account.');
  const superRole = await prisma.role.findUnique({ where: { key: 'SUPER_ADMIN' } });
  if (existing.isActive && existing.role?.key === 'SUPER_ADMIN' && (!isActive || roleId !== superRole?.id)) {
    const superCount = await prisma.user.count({ where: { role: { key: 'SUPER_ADMIN' }, isActive: true } });
    if (superCount <= 1) throw new ApiError(400, 'At least one active Super Administrator is required.');
  }

  const conflict = await prisma.user.findUnique({ where: { username } });
  if (conflict && conflict.id !== id) throw new ApiError(409, 'That username already exists.');

  if (password) assertStrongPassword(password);

  const row = await prisma.user.update({
    where: { id },
    data: {
      username,
      displayName,
      email,
      roleId,
      isActive,
      ...(password ? { passwordHash: hashPassword(password) } : {}),
    },
    include: userInclude,
  });
  // Changing your own password ends your other sessions, not this one.
  if (password && id === current.id) setSessionCookie(res, id, row.passwordHash);
  await audit(res.locals.user, 'user.update', 'user', id, { username });
  res.json(userDto(row));
});

adminRouter.delete('/users/:id', requirePermission('users.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'User id');
  const current = res.locals.user as AuthedUser;
  if (id === current.id) throw new ApiError(400, 'You cannot delete your own account.');

  const existing = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!existing) throw new ApiError(404, 'That user no longer exists.');

  if (existing.role?.key === 'SUPER_ADMIN') {
    const superCount = await prisma.user.count({ where: { role: { key: 'SUPER_ADMIN' }, isActive: true } });
    if (superCount <= 1) throw new ApiError(400, 'At least one active Super Administrator is required.');
  }

  await prisma.user.delete({ where: { id } });
  await audit(res.locals.user, 'user.delete', 'user', id, { username: existing.username });
  res.status(204).end();
});

adminRouter.get('/roles', requirePermission('users.manage'), async (_req, res) => {
  const rows = await prisma.role.findMany({
    orderBy: { createdAt: 'asc' },
    include: { permissions: { include: { permission: true } } },
  });
  res.json(rows.map(roleDto));
});

// ---------- Audit log ----------
adminRouter.get('/audit', requirePermission('audit.view'), async (req, res) => {
  const raw = Number(req.query.limit ?? 100);
  const limit = Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 200) : 100;
  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { user: { select: { username: true } } },
  });
  res.json(rows.map(auditDto));
});

// ---------- People & governance ----------
const GOVERNANCE_BODIES = ['council', 'wdc', 'staff'] as const;
const COMMITTEE_ROLES = ['chairperson', 'vice_chairperson', 'secretary', 'member'] as const;

const personInclude = {
  appointments: { include: { term: true }, orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }] },
};

function personData(body: Body) {
  return {
    nameEn: text(body, 'nameEn', { label: 'Name (English)', max: 160 }),
    nameDv: text(body, 'nameDv', { label: 'Name (Dhivehi)', max: 160 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 160, required: false }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 160, required: false }),
    biographyEn: text(body, 'biographyEn', { label: 'Biography (English)', max: 10_000, required: false }),
    biographyDv: text(body, 'biographyDv', { label: 'Biography (Dhivehi)', max: 10_000, required: false }),
    email: text(body, 'email', { label: 'Email', max: 160, required: false }),
    phone: text(body, 'phone', { label: 'Phone', max: 80, required: false }),
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
  };
}

// Names only, so sitting editors can pick people without access to their records.
adminRouter.get('/sitting-people', requirePermission('sittings.manage'), async (_req, res) => {
  const rows = await prisma.person.findMany({ select: { id: true, nameEn: true, nameDv: true }, orderBy: { nameEn: 'asc' } });
  res.json(rows);
});

adminRouter.get('/people', requirePermission('people.manage'), async (_req, res) => {
  const rows = await prisma.person.findMany({ orderBy: { createdAt: 'asc' }, include: personInclude });
  res.json(rows.map(personDto));
});

adminRouter.post('/people', requirePermission('people.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.person.create({ data: personData(body), include: personInclude });
  await audit(res.locals.user, 'person.create', 'person', row.id, { nameEn: row.nameEn });
  res.status(201).json(personDto(row));
});

adminRouter.put('/people/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Person id');
  const body = asObject(req.body);
  const row = await prisma.person.update({ where: { id }, data: personData(body), include: personInclude });
  await audit(res.locals.user, 'person.update', 'person', id, { nameEn: row.nameEn });
  res.json(personDto(row));
});

adminRouter.delete('/people/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Person id');
  if (await prisma.positionAssignment.count({ where: { personId: id } })) {
    throw new ApiError(
      409,
      'This person has organisation position history. End or remove their assignments first, or deactivate the person instead.'
    );
  }
  const removed = await prisma.person.delete({ where: { id } });
  await removeMediaFile(removed.photoFile);
  await audit(res.locals.user, 'person.delete', 'person', id);
  res.status(204).end();
});

adminRouter.post('/people/:id/photo', requirePermission('people.manage'), (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      next(uploadError(error, 'Photo'));
      return;
    }
    void handlePhotoUpload(req, res).catch(next);
  });
});

async function handlePhotoUpload(req: Request, res: Response): Promise<void> {
  const id = uuidParam(req.params.id, 'Person id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectMedia(req.file.buffer, req.file.originalname);
  if (kind?.kind !== 'image' || kind.ext === 'svg') throw new ApiError(400, 'Choose a PNG, JPG, WEBP or GIF image.');
  const existing = await prisma.person.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');

  const fileName = await storeMediaFile(req.file.buffer, kind.ext);
  const row = await prisma.person.update({ where: { id }, data: { photoFile: fileName }, include: personInclude });
  await removeMediaFile(existing.photoFile);
  await audit(res.locals.user, 'person.photo', 'person', id);
  res.json(personDto(row));
}

adminRouter.delete('/people/:id/photo', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Person id');
  const existing = await prisma.person.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');
  const row = await prisma.person.update({ where: { id }, data: { photoFile: null }, include: personInclude });
  await removeMediaFile(existing.photoFile);
  await audit(res.locals.user, 'person.photo_remove', 'person', id);
  res.json(personDto(row));
});

function appointmentData(body: Body) {
  const termId = body.termId === undefined || body.termId === null || body.termId === ''
    ? null
    : uuidParam(body.termId, 'Term id');
  return {
    personId: uuidParam(body.personId, 'Person id'),
    body: oneOf(body, 'body', GOVERNANCE_BODIES, 'Body'),
    positionEn: text(body, 'positionEn', { label: 'Position (English)', max: 160 }),
    positionDv: text(body, 'positionDv', { label: 'Position (Dhivehi)', max: 160 }),
    termId,
    startDate: dateOnly(body, 'startDate', 'Start date', { required: true }) ?? new Date(),
    endDate: dateOnly(body, 'endDate', 'End date'),
    isCurrent: typeof body.isCurrent === 'boolean' ? body.isCurrent : true,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

async function assertAppointmentTerm(termId: string | null, governanceBody: string): Promise<void> {
  if (!termId) return;
  const term = await prisma.term.findUnique({ where: { id: termId } });
  if (!term) throw new ApiError(400, 'Select a valid term.');
  if (term.body !== governanceBody) {
    const termBody = term.body === 'wdc' ? 'WDC' : term.body === 'staff' ? 'Staff' : 'Council';
    const appointmentBody = governanceBody === 'wdc' ? 'WDC' : governanceBody === 'staff' ? 'Staff' : 'Council';
    throw new ApiError(400, `The selected term (${term.name}) is a ${termBody} term, not a ${appointmentBody} term.`);
  }
}

adminRouter.post('/appointments', requirePermission('people.manage'), async (req, res) => {
  const body = asObject(req.body);
  const data = appointmentData(body);
  await assertAppointmentTerm(data.termId, data.body);
  const row = await prisma.appointment.create({ data, include: { term: true } });
  await audit(res.locals.user, 'appointment.create', 'appointment', row.id, { personId: row.personId });
  res.status(201).json(appointmentDto(row));
});

adminRouter.put('/appointments/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Appointment id');
  const body = asObject(req.body);
  const data = appointmentData(body);
  await assertAppointmentTerm(data.termId, data.body);
  const row = await prisma.appointment.update({ where: { id }, data, include: { term: true } });
  await audit(res.locals.user, 'appointment.update', 'appointment', id);
  res.json(appointmentDto(row));
});

adminRouter.delete('/appointments/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Appointment id');
  await prisma.appointment.delete({ where: { id } });
  await audit(res.locals.user, 'appointment.delete', 'appointment', id);
  res.status(204).end();
});

function termLabel(body: string, number: number): string {
  if (body === 'wdc') return `WDC Term ${number}`;
  if (body === 'staff') return `Staff Term ${number}`;
  return `Council Term ${number}`;
}

function parseTermNumber(raw: unknown, required: boolean): number | null {
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new ApiError(400, 'Term number is required.');
    return null;
  }
  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 999) {
    throw new ApiError(400, 'Term number must be a whole number between 1 and 999.');
  }
  return value;
}

function assertTermDates(startDate: Date, endDate: Date | null): void {
  if (endDate && endDate.getTime() <= startDate.getTime()) {
    throw new ApiError(400, 'End date must be after the start date.');
  }
}

function isTermUniqueError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === 'P2002');
}

function termData(body: Body, forCreate = false) {
  const governanceBody = oneOf(body, 'body', GOVERNANCE_BODIES, 'Body');
  const number = parseTermNumber(body.number, forCreate);
  const customName = text(body, 'name', { label: 'Term name', max: 160, required: false }).trim();
  if (number === null && !customName) throw new ApiError(400, 'Term number is required.');
  const startDate = dateOnly(body, 'startDate', 'Start date', { required: true }) ?? new Date();
  const endDate = dateOnly(body, 'endDate', 'End date');
  assertTermDates(startDate, endDate);
  return {
    // When a number is set the name is always generated from body + number,
    // e.g. "Council Term 5" / "WDC Term 3". Legacy terms can keep a custom name.
    name: number !== null ? termLabel(governanceBody, number) : customName,
    body: governanceBody,
    number,
    startDate,
    endDate,
    isCurrent: typeof body.isCurrent === 'boolean' ? body.isCurrent : false,
  };
}

adminRouter.get('/terms', requirePermission('people.manage'), async (_req, res) => {
  const rows = await prisma.term.findMany({ orderBy: [{ body: 'asc' }, { startDate: 'desc' }] });
  res.json(rows.map(termDto));
});

// One shared period (same start/end date) with a separate term number per
// body, e.g. Council term 5 and WDC term 3 for 2026-2031.
adminRouter.post('/terms/period', requirePermission('people.manage'), async (req, res) => {
  const body = asObject(req.body);
  const startDate = dateOnly(body, 'startDate', 'Start date', { required: true }) as Date;
  const endDate = dateOnly(body, 'endDate', 'End date');
  assertTermDates(startDate, endDate);

  const rawTerms = body.terms;
  if (!Array.isArray(rawTerms) || rawTerms.length === 0) {
    throw new ApiError(400, 'Add at least one body term for this period.');
  }
  if (rawTerms.length > GOVERNANCE_BODIES.length) {
    throw new ApiError(400, 'A period can contain at most one Council, WDC and Staff term.');
  }
  const entries = rawTerms.map((raw) => {
    const item = asObject(raw);
    return {
      body: oneOf(item, 'body', GOVERNANCE_BODIES, 'Body'),
      number: parseTermNumber(item.number, true) as number,
      isCurrent: typeof item.isCurrent === 'boolean' ? item.isCurrent : false,
    };
  });
  if (new Set(entries.map((entry) => entry.body)).size !== entries.length) {
    throw new ApiError(400, 'Each body can appear only once in a term period.');
  }

  try {
    const rows = await prisma.$transaction(async (tx) => {
      const created = [];
      for (const entry of entries) {
        if (entry.isCurrent) {
          await tx.term.updateMany({ where: { body: entry.body, isCurrent: true }, data: { isCurrent: false } });
        }
        created.push(
          await tx.term.create({
            data: {
              name: termLabel(entry.body, entry.number),
              body: entry.body,
              number: entry.number,
              startDate,
              endDate,
              isCurrent: entry.isCurrent,
            },
          })
        );
      }
      return created;
    });
    await audit(res.locals.user, 'term.period_create', 'term', rows[0].id, {
      startDate: startDate.toISOString().slice(0, 10),
      terms: entries.map((entry) => termLabel(entry.body, entry.number)),
    });
    res.status(201).json(rows.map(termDto));
  } catch (error) {
    if (isTermUniqueError(error)) {
      throw new ApiError(409, 'One of these term numbers already exists for its body. Check the Council, WDC or Staff term number.');
    }
    throw error;
  }
});

adminRouter.post('/terms', requirePermission('people.manage'), async (req, res) => {
  const body = asObject(req.body);
  const data = termData(body, true);
  try {
    const row = await prisma.$transaction(async (tx) => {
      if (data.isCurrent) {
        await tx.term.updateMany({ where: { body: data.body, isCurrent: true }, data: { isCurrent: false } });
      }
      return tx.term.create({ data });
    });
    await audit(res.locals.user, 'term.create', 'term', row.id, { name: row.name });
    res.status(201).json(termDto(row));
  } catch (error) {
    if (isTermUniqueError(error)) throw new ApiError(409, `${data.name} already exists.`);
    throw error;
  }
});

adminRouter.put('/terms/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Term id');
  const existing = await prisma.term.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That term no longer exists.');
  const body = asObject(req.body);
  const data = termData(body, false);
  try {
    const row = await prisma.$transaction(async (tx) => {
      if (data.isCurrent) {
        await tx.term.updateMany({ where: { body: data.body, isCurrent: true, id: { not: id } }, data: { isCurrent: false } });
      }
      // Terms sharing the same period keep a common start/end date when one of
      // them is edited. Changing the dates updates every body in the period.
      const datesChanged =
        data.startDate.getTime() !== existing.startDate.getTime() ||
        (data.endDate ? data.endDate.getTime() : null) !== (existing.endDate ? existing.endDate.getTime() : null);
      if (datesChanged) {
        await tx.term.updateMany({
          where: { id: { not: id }, startDate: existing.startDate, endDate: existing.endDate },
          data: { startDate: data.startDate, endDate: data.endDate },
        });
      }
      return tx.term.update({ where: { id }, data });
    });
    await audit(res.locals.user, 'term.update', 'term', id, { name: row.name });
    res.json(termDto(row));
  } catch (error) {
    if (isTermUniqueError(error)) throw new ApiError(409, `${data.name} already exists.`);
    throw error;
  }
});

adminRouter.delete('/terms/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Term id');
  await prisma.term.delete({ where: { id } });
  await audit(res.locals.user, 'term.delete', 'term', id);
  res.status(204).end();
});

const committeeInclude = {
  members: { include: { person: true }, orderBy: [{ sortOrder: 'asc' as const }] },
};

function committeeData(body: Body) {
  return {
    nameEn: text(body, 'nameEn', { label: 'Committee name (English)', max: 200 }),
    nameDv: text(body, 'nameDv', { label: 'Committee name (Dhivehi)', max: 200 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    establishedDate: dateOnly(body, 'establishedDate', 'Established date'),
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

adminRouter.get('/committees', requirePermission('committees.manage'), async (_req, res) => {
  const rows = await prisma.committee.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], include: committeeInclude });
  res.json(rows.map(committeeDto));
});

adminRouter.post('/committees', requirePermission('committees.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.committee.create({ data: committeeData(body), include: committeeInclude });
  await audit(res.locals.user, 'committee.create', 'committee', row.id, { nameEn: row.nameEn });
  res.status(201).json(committeeDto(row));
});

adminRouter.put('/committees/:id', requirePermission('committees.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Committee id');
  const body = asObject(req.body);
  const row = await prisma.committee.update({ where: { id }, data: committeeData(body), include: committeeInclude });
  await audit(res.locals.user, 'committee.update', 'committee', id, { nameEn: row.nameEn });
  res.json(committeeDto(row));
});

adminRouter.delete('/committees/:id', requirePermission('committees.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Committee id');
  await prisma.committee.delete({ where: { id } });
  await audit(res.locals.user, 'committee.delete', 'committee', id);
  res.status(204).end();
});

async function membershipData(body: Body) {
  const committeeId = uuidParam(body.committeeId, 'Committee id');
  const committee = await prisma.committee.findUnique({ where: { id: committeeId }, select: { id: true } });
  if (!committee) throw new ApiError(400, 'Select a valid committee.');
  const role = oneOf(body, 'role', COMMITTEE_ROLES, 'Role');
  const startDate = dateOnly(body, 'startDate', 'Start date', { required: true }) ?? new Date();
  const endDate = dateOnly(body, 'endDate', 'End date');
  const sortOrder = integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 });
  const rawPersonId = body.personId;

  if (rawPersonId !== undefined && rawPersonId !== null && rawPersonId !== '') {
    const personId = uuidParam(rawPersonId, 'Person id');
    const person = await prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
    if (!person) throw new ApiError(400, 'Select a valid person.');
    return {
      committeeId,
      personId,
      externalNameEn: '',
      externalNameDv: '',
      externalTitleEn: '',
      externalTitleDv: '',
      externalOrganisationEn: '',
      externalOrganisationDv: '',
      role,
      startDate,
      endDate,
      sortOrder,
    };
  }

  const externalNameEn = text(body, 'externalNameEn', { label: 'External member name (English)', max: 160 });
  const externalNameDv = text(body, 'externalNameDv', { label: 'External member name (Dhivehi)', max: 160, required: false });
  return {
    committeeId,
    personId: null,
    externalNameEn,
    externalNameDv: externalNameDv || externalNameEn,
    externalTitleEn: text(body, 'externalTitleEn', { label: 'External member position (English)', max: 160, required: false }),
    externalTitleDv: text(body, 'externalTitleDv', { label: 'External member position (Dhivehi)', max: 160, required: false }),
    externalOrganisationEn: text(body, 'externalOrganisationEn', { label: 'External organisation (English)', max: 200, required: false }),
    externalOrganisationDv: text(body, 'externalOrganisationDv', { label: 'External organisation (Dhivehi)', max: 200, required: false }),
    role,
    startDate,
    endDate,
    sortOrder,
  };
}

adminRouter.post('/committee-members', requirePermission('committees.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.committeeMembership.create({ data: await membershipData(body) });
  await audit(res.locals.user, 'membership.create', 'committee_membership', row.id, {
    committeeId: row.committeeId,
    personId: row.personId,
    external: row.personId === null,
  });
  res.status(201).json({ id: row.id });
});

adminRouter.delete('/committee-members/:id', requirePermission('committees.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Membership id');
  await prisma.committeeMembership.delete({ where: { id } });
  await audit(res.locals.user, 'membership.delete', 'committee_membership', id);
  res.status(204).end();
});

// ---------- Organisation chart ----------
async function orgUnitData(body: Body, id?: string) {
  const parentId = body.parentId ? uuidParam(body.parentId, 'Parent id') : null;
  // Walking up from the new parent must never reach the unit being moved.
  for (let current = parentId; current; ) {
    if (current === id) throw new ApiError(400, 'A unit cannot sit under itself.');
    const parent: { parentId: string | null } | null = await prisma.orgUnit.findUnique({ where: { id: current }, select: { parentId: true } });
    if (!parent) throw new ApiError(400, 'That parent no longer exists.');
    current = parent.parentId;
  }
  return {
    nameEn: text(body, 'nameEn', { label: 'Name (English)', max: 200 }),
    nameDv: text(body, 'nameDv', { label: 'Name (Dhivehi)', max: 200 }),
    roleEn: text(body, 'roleEn', { label: 'Role (English)', max: 200, required: false }),
    roleDv: text(body, 'roleDv', { label: 'Role (Dhivehi)', max: 200, required: false }),
    parentId,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

adminRouter.get('/structure', requirePermission('people.manage'), async (_req, res) => {
  const rows = await prisma.orgUnit.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  res.json(rows.map(orgUnitDto));
});

adminRouter.post('/structure', requirePermission('people.manage'), async (req, res) => {
  const row = await prisma.orgUnit.create({ data: await orgUnitData(asObject(req.body)) });
  await audit(res.locals.user, 'org_unit.create', 'org_unit', row.id, { nameEn: row.nameEn });
  res.status(201).json(orgUnitDto(row));
});

adminRouter.put('/structure/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Unit id');
  const row = await prisma.orgUnit.update({ where: { id }, data: await orgUnitData(asObject(req.body), id) });
  await audit(res.locals.user, 'org_unit.update', 'org_unit', id, { nameEn: row.nameEn });
  res.json(orgUnitDto(row));
});

adminRouter.delete('/structure/:id', requirePermission('people.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Unit id');
  if (await prisma.orgUnit.count({ where: { parentId: id } })) {
    throw new ApiError(409, 'Move or delete the units under this one first.');
  }
  await prisma.orgUnit.delete({ where: { id } });
  await audit(res.locals.user, 'org_unit.delete', 'org_unit', id);
  res.status(204).end();
});

// ---------- Sittings ----------
const SITTING_BODIES = ['council', 'wdc'] as const;
const SITTING_TYPES = ['regular', 'special', 'emergency'] as const;
const SITTING_STATUSES = ['draft', 'scheduled', 'in_progress', 'completed', 'postponed', 'adjourned', 'cancelled', 'archived'] as const;
const ATTENDANCE_STATUSES = ['present', 'absent', 'on_leave', 'excused'] as const;

const sittingInclude = {
  agendaItems: { include: { responsiblePerson: true }, orderBy: [{ sortOrder: 'asc' as const }] },
  attendance: { include: { person: true } },
  presidingPerson: true,
  attachments: { orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }] },
};

function optionalPersonId(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  return uuidParam(raw, 'Person id');
}

function sittingData(body: Body) {
  return {
    reference: text(body, 'reference', { label: 'Reference', max: 80 }),
    body: oneOf(body, 'body', SITTING_BODIES, 'Body'),
    type: oneOf(body, 'type', SITTING_TYPES, 'Type'),
    status: oneOf(body, 'status', SITTING_STATUSES, 'Status'),
    isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : false,
    date: dateOnly(body, 'date', 'Sitting date', { required: true }) ?? new Date(),
    startTime: text(body, 'startTime', { label: 'Start time', max: 10, required: false }),
    endTime: text(body, 'endTime', { label: 'End time', max: 10, required: false }),
    venue: text(body, 'venue', { label: 'Venue', max: 200, required: false }),
    presidingPersonId: optionalPersonId(body.presidingPersonId),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    minutesEn: text(body, 'minutesEn', { label: 'Minutes (English)', max: 100_000, required: false }),
    minutesDv: text(body, 'minutesDv', { label: 'Minutes (Dhivehi)', max: 100_000, required: false }),
  };
}

adminRouter.get('/sittings', requirePermission('sittings.manage'), async (_req, res) => {
  const rows = await prisma.sitting.findMany({ orderBy: { date: 'desc' }, include: sittingInclude });
  res.json(rows.map(sittingDto));
});

adminRouter.post('/sittings', requirePermission('sittings.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.sitting.create({ data: sittingData(body), include: sittingInclude });
  await audit(res.locals.user, 'sitting.create', 'sitting', row.id, { reference: row.reference });
  res.status(201).json(sittingDto(row));
});

adminRouter.put('/sittings/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Sitting id');
  const body = asObject(req.body);
  const row = await prisma.sitting.update({ where: { id }, data: sittingData(body), include: sittingInclude });
  await audit(res.locals.user, 'sitting.update', 'sitting', id, { reference: row.reference });
  res.json(sittingDto(row));
});

adminRouter.delete('/sittings/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Sitting id');
  const files = await prisma.sittingAttachment.findMany({ where: { sittingId: id } });
  await prisma.sitting.delete({ where: { id } });
  for (const a of files) await removeAttachmentFile(a.file);
  await audit(res.locals.user, 'sitting.delete', 'sitting', id);
  res.status(204).end();
});

adminRouter.post('/sittings/:id/attachments', requirePermission('sittings.manage'), (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      next(uploadError(error, 'Attachment'));
      return;
    }
    void handleSittingAttachmentUpload(req, res).catch(next);
  });
});

async function handleSittingAttachmentUpload(req: Request, res: Response): Promise<void> {
  const sittingId = uuidParam(req.params.id, 'Sitting id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectAttachment(req.file.buffer, req.file.originalname, req.file.mimetype);
  if (!kind) {
    throw new ApiError(400, 'Unsupported file type. Allowed: PDF, images (PNG/JPG/WEBP), TXT/CSV, Word, Excel, PowerPoint.');
  }
  const sitting = await prisma.sitting.findUnique({ where: { id: sittingId }, select: { id: true } });
  if (!sitting) throw new ApiError(404, 'That record no longer exists.');

  const fileName = await storeAttachmentFile(req.file.buffer, kind.ext);
  try {
    const last = await prisma.sittingAttachment.findFirst({ where: { sittingId }, orderBy: { sortOrder: 'desc' } });
    await prisma.sittingAttachment.create({
      data: {
        sittingId,
        name: attachmentDisplayName(req.file.originalname),
        file: fileName,
        mimeType: kind.mime,
        size: req.file.size,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  } catch (error) {
    await removeAttachmentFile(fileName);
    throw error;
  }
  await audit(res.locals.user, 'sitting.attachment_add', 'sitting', sittingId);
  const updated = await prisma.sitting.findUniqueOrThrow({ where: { id: sittingId }, include: sittingInclude });
  res.status(201).json(sittingDto(updated));
}

adminRouter.delete('/sittings/:id/attachments/:attachmentId', requirePermission('sittings.manage'), async (req, res) => {
  const sittingId = uuidParam(req.params.id, 'Sitting id');
  const attachmentId = uuidParam(req.params.attachmentId, 'Attachment id');
  const row = await prisma.sittingAttachment.findUnique({ where: { id: attachmentId } });
  if (!row || row.sittingId !== sittingId) throw new ApiError(404, 'That attachment no longer exists.');
  await prisma.sittingAttachment.delete({ where: { id: attachmentId } });
  await removeAttachmentFile(row.file);
  await audit(res.locals.user, 'sitting.attachment_remove', 'sitting', sittingId);
  const updated = await prisma.sitting.findUniqueOrThrow({ where: { id: sittingId }, include: sittingInclude });
  res.json(sittingDto(updated));
});

function agendaItemData(body: Body) {
  return {
    sittingId: uuidParam(body.sittingId, 'Sitting id'),
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
    reference: text(body, 'reference', { label: 'Item reference', max: 80, required: false }),
    titleEn: text(body, 'titleEn', { label: 'Item title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Item title (Dhivehi)', max: 300 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Item description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Item description (Dhivehi)', max: 4000, required: false }),
    responsiblePersonId: optionalPersonId(body.responsiblePersonId),
    outcomeEn: text(body, 'outcomeEn', { label: 'Outcome (English)', max: 4000, required: false }),
    outcomeDv: text(body, 'outcomeDv', { label: 'Outcome (Dhivehi)', max: 4000, required: false }),
    notes: text(body, 'notes', { label: 'Notes', max: 4000, required: false }),
    isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : true,
  };
}

adminRouter.post('/agenda-items', requirePermission('sittings.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.sittingAgendaItem.create({ data: agendaItemData(body), include: { responsiblePerson: true } });
  await audit(res.locals.user, 'agenda_item.create', 'sitting_agenda_item', row.id);
  res.status(201).json(agendaItemDto(row));
});

adminRouter.put('/agenda-items/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Agenda item id');
  const body = asObject(req.body);
  const row = await prisma.sittingAgendaItem.update({ where: { id }, data: agendaItemData(body), include: { responsiblePerson: true } });
  await audit(res.locals.user, 'agenda_item.update', 'sitting_agenda_item', id);
  res.json(agendaItemDto(row));
});

adminRouter.delete('/agenda-items/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Agenda item id');
  await prisma.sittingAgendaItem.delete({ where: { id } });
  await audit(res.locals.user, 'agenda_item.delete', 'sitting_agenda_item', id);
  res.status(204).end();
});

function attendanceData(body: Body) {
  return {
    sittingId: uuidParam(body.sittingId, 'Sitting id'),
    personId: uuidParam(body.personId, 'Person id'),
    status: oneOf(body, 'status', ATTENDANCE_STATUSES, 'Attendance status'),
    remarks: text(body, 'remarks', { label: 'Remarks', max: 400, required: false }),
  };
}

adminRouter.post('/attendance', requirePermission('sittings.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.sittingAttendance.create({ data: attendanceData(body), include: { person: true } });
  await audit(res.locals.user, 'attendance.create', 'sitting_attendance', row.id);
  res.status(201).json(attendanceDto(row));
});

adminRouter.put('/attendance/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Attendance id');
  const body = asObject(req.body);
  const row = await prisma.sittingAttendance.update({
    where: { id },
    data: {
      status: oneOf(body, 'status', ATTENDANCE_STATUSES, 'Attendance status'),
      remarks: text(body, 'remarks', { label: 'Remarks', max: 400, required: false }),
    },
    include: { person: true },
  });
  await audit(res.locals.user, 'attendance.update', 'sitting_attendance', id);
  res.json(attendanceDto(row));
});

adminRouter.delete('/attendance/:id', requirePermission('sittings.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Attendance id');
  await prisma.sittingAttendance.delete({ where: { id } });
  await audit(res.locals.user, 'attendance.delete', 'sitting_attendance', id);
  res.status(204).end();
});

// ---------- Resolutions ----------
const RESOLUTION_STATUSES = ['draft', 'approved', 'implemented', 'deferred', 'cancelled'] as const;

const resolutionInclude = { updates: { orderBy: [{ date: 'desc' as const }] } };

function optionalUuid(raw: unknown, label: string): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  return uuidParam(raw, label);
}

function resolutionData(body: Body) {
  return {
    reference: text(body, 'reference', { label: 'Reference', max: 80 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 10_000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 10_000, required: false }),
    sittingId: optionalUuid(body.sittingId, 'Sitting id'),
    agendaItemId: optionalUuid(body.agendaItemId, 'Agenda item id'),
    decisionDate: dateOnly(body, 'decisionDate', 'Decision date', { required: true }) ?? new Date(),
    status: oneOf(body, 'status', RESOLUTION_STATUSES, 'Status'),
    responsibleEn: text(body, 'responsibleEn', { label: 'Responsible (English)', max: 300, required: false }),
    responsibleDv: text(body, 'responsibleDv', { label: 'Responsible (Dhivehi)', max: 300, required: false }),
    isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : false,
  };
}

adminRouter.get('/resolutions', requirePermission('resolutions.manage'), async (_req, res) => {
  const rows = await prisma.resolution.findMany({ orderBy: { decisionDate: 'desc' }, include: resolutionInclude });
  res.json(rows.map(resolutionDto));
});

adminRouter.post('/resolutions', requirePermission('resolutions.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.resolution.create({ data: resolutionData(body), include: resolutionInclude });
  await audit(res.locals.user, 'resolution.create', 'resolution', row.id, { reference: row.reference });
  res.status(201).json(resolutionDto(row));
});

adminRouter.put('/resolutions/:id', requirePermission('resolutions.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Resolution id');
  const body = asObject(req.body);
  const row = await prisma.resolution.update({ where: { id }, data: resolutionData(body), include: resolutionInclude });
  await audit(res.locals.user, 'resolution.update', 'resolution', id, { reference: row.reference });
  res.json(resolutionDto(row));
});

adminRouter.delete('/resolutions/:id', requirePermission('resolutions.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Resolution id');
  await prisma.resolution.delete({ where: { id } });
  await audit(res.locals.user, 'resolution.delete', 'resolution', id);
  res.status(204).end();
});

adminRouter.post('/resolution-updates', requirePermission('resolutions.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.resolutionUpdate.create({
    data: {
      resolutionId: uuidParam(body.resolutionId, 'Resolution id'),
      noteEn: text(body, 'noteEn', { label: 'Update note (English)', max: 4000, required: false }),
      noteDv: text(body, 'noteDv', { label: 'Update note (Dhivehi)', max: 4000, required: false }),
      date: dateOnly(body, 'date', 'Update date', { required: true }) ?? new Date(),
    },
  });
  await audit(res.locals.user, 'resolution_update.create', 'resolution_update', row.id);
  res.status(201).json(resolutionUpdateDto(row));
});

adminRouter.delete('/resolution-updates/:id', requirePermission('resolutions.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Resolution update id');
  await prisma.resolutionUpdate.delete({ where: { id } });
  await audit(res.locals.user, 'resolution_update.delete', 'resolution_update', id);
  res.status(204).end();
});

// ---------- News ----------
const NEWS_CATEGORIES = ['general', 'council', 'development', 'community', 'event', 'visit'] as const;
const SOCIAL_PLATFORMS = ['facebook', 'youtube', 'instagram', 'x', 'tiktok', 'linkedin', 'viber', 'whatsapp'] as const;

function newsData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    summaryEn: text(body, 'summaryEn', { label: 'Summary (English)', max: 2000, required: false }),
    summaryDv: text(body, 'summaryDv', { label: 'Summary (Dhivehi)', max: 2000, required: false }),
    bodyEn: text(body, 'bodyEn', { label: 'Body (English)', max: 100_000, required: false }),
    bodyDv: text(body, 'bodyDv', { label: 'Body (Dhivehi)', max: 100_000, required: false }),
    category: oneOf(body, 'category', NEWS_CATEGORIES, 'Category'),
    publishedDate: dateOnly(body, 'publishedDate', 'Published date', { required: true }) ?? new Date(),
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : false,
    featured: typeof body.featured === 'boolean' ? body.featured : false,
    author: text(body, 'author', { label: 'Author', max: 160, required: false }),
  };
}

adminRouter.get('/news', requirePermission('news.manage'), async (_req, res) => {
  const rows = await prisma.newsArticle.findMany({ orderBy: { publishedDate: 'desc' } });
  res.json(rows.map(newsArticleDto));
});

adminRouter.post('/news', requirePermission('news.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.newsArticle.create({ data: newsData(body) });
  await audit(res.locals.user, 'news.create', 'news_article', row.id, { titleEn: row.titleEn });
  res.status(201).json(newsArticleDto(row));
});

adminRouter.put('/news/:id', requirePermission('news.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'News article id');
  const body = asObject(req.body);
  const row = await prisma.newsArticle.update({ where: { id }, data: newsData(body) });
  await audit(res.locals.user, 'news.update', 'news_article', id, { titleEn: row.titleEn });
  res.json(newsArticleDto(row));
});

adminRouter.delete('/news/:id', requirePermission('news.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'News article id');
  await prisma.newsArticle.delete({ where: { id } });
  await audit(res.locals.user, 'news.delete', 'news_article', id);
  res.status(204).end();
});

// ---------- Social links ----------
function socialUrl(raw: unknown, label: string): string {
  if (typeof raw !== 'string') throw new ApiError(400, `${label} must be text.`);
  const value = raw.trim();
  if (value.length === 0) throw new ApiError(400, `${label} is required.`);
  if (value.length > 500) throw new ApiError(400, `${label} must be 500 characters or fewer.`);
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('bad');
  } catch {
    throw new ApiError(400, `${label} must be a valid http(s) URL.`);
  }
  return value;
}

function socialLinkData(body: Body) {
  return {
    platform: oneOf(body, 'platform', SOCIAL_PLATFORMS, 'Platform'),
    url: socialUrl(body.url, 'URL'),
    isEnabled: typeof body.isEnabled === 'boolean' ? body.isEnabled : true,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

adminRouter.get('/social-links', requirePermission('branding.manage'), async (_req, res) => {
  const rows = await prisma.socialLink.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  res.json(rows.map(socialLinkDto));
});

adminRouter.post('/social-links', requirePermission('branding.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.socialLink.create({ data: socialLinkData(body) });
  await audit(res.locals.user, 'social_link.create', 'social_link', row.id, { platform: row.platform });
  res.status(201).json(await fullSettings());
});

adminRouter.put('/social-links/:id', requirePermission('branding.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Social link id');
  const body = asObject(req.body);
  await prisma.socialLink.update({ where: { id }, data: socialLinkData(body) });
  await audit(res.locals.user, 'social_link.update', 'social_link', id);
  res.json(await fullSettings());
});

adminRouter.delete('/social-links/:id', requirePermission('branding.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Social link id');
  await prisma.socialLink.delete({ where: { id } });
  await audit(res.locals.user, 'social_link.delete', 'social_link', id);
  res.json(await fullSettings());
});

// ---------- Document repository ----------
const DOCUMENT_CATEGORIES = ['guideline', 'regulation', 'policy', 'council_publication', 'wdc_publication', 'form', 'circular', 'official_notice', 'manual', 'other'] as const;
const DOCUMENT_VISIBILITIES = ['public', 'restricted', 'internal'] as const;

function documentData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    reference: text(body, 'reference', { label: 'Reference', max: 80 }),
    category: oneOf(body, 'category', DOCUMENT_CATEGORIES, 'Category'),
    documentDate: dateOnly(body, 'documentDate', 'Document date', { required: true }) ?? new Date(),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    visibility: oneOf(body, 'visibility', DOCUMENT_VISIBILITIES, 'Visibility'),
  };
}

adminRouter.get('/documents', requirePermission('documents.manage'), async (_req, res) => {
  const rows = await prisma.document.findMany({ orderBy: { documentDate: 'desc' } });
  res.json(rows.map(documentDto));
});

adminRouter.post('/documents', requirePermission('documents.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.document.create({ data: documentData(body) });
  await audit(res.locals.user, 'document.create', 'document', row.id, { titleEn: row.titleEn });
  res.status(201).json(documentDto(row));
});

adminRouter.put('/documents/:id', requirePermission('documents.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Document id');
  const body = asObject(req.body);
  const row = await prisma.document.update({ where: { id }, data: documentData(body) });
  await audit(res.locals.user, 'document.update', 'document', id, { titleEn: row.titleEn });
  res.json(documentDto(row));
});

adminRouter.delete('/documents/:id', requirePermission('documents.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Document id');
  const existing = await prisma.document.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');
  await prisma.document.delete({ where: { id } });
  if (existing.file) await removeAttachmentFile(existing.file);
  await audit(res.locals.user, 'document.delete', 'document', id);
  res.status(204).end();
});

async function handleDocumentFileUpload(req: Request, res: Response): Promise<void> {
  const documentId = uuidParam(req.params.id, 'Document id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectAttachment(req.file.buffer, req.file.originalname, req.file.mimetype);
  if (!kind) {
    throw new ApiError(400, 'Unsupported file type. Allowed: PDF, images (PNG/JPG/WEBP), TXT/CSV, Word, Excel, PowerPoint.');
  }
  const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { id: true, file: true } });
  if (!doc) throw new ApiError(404, 'That document no longer exists.');

  const fileName = await storeAttachmentFile(req.file.buffer, kind.ext);
  try {
    await prisma.document.update({
      where: { id: documentId },
      data: {
        file: fileName,
        fileName: attachmentDisplayName(req.file.originalname),
        mimeType: kind.mime,
        size: req.file.size,
      },
    });
  } catch (error) {
    await removeAttachmentFile(fileName);
    throw error;
  }
  if (doc.file && doc.file !== fileName) await removeAttachmentFile(doc.file);

  const updated = await prisma.document.findUnique({ where: { id: documentId } });
  if (!updated) throw new ApiError(404, 'That document no longer exists.');
  res.status(201).json(documentDto(updated));
}

adminRouter.post('/documents/:id/file', requirePermission('documents.manage'), (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'File must be 10 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'File upload failed.'));
      return;
    }
    void handleDocumentFileUpload(req, res).catch(next);
  });
});

adminRouter.delete('/documents/:id/file', requirePermission('documents.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Document id');
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) throw new ApiError(404, 'That document no longer exists.');
  if (doc.file) {
    await prisma.document.update({ where: { id }, data: { file: null, fileName: null, mimeType: null, size: null } });
    await removeAttachmentFile(doc.file);
  }
  const updated = await prisma.document.findUnique({ where: { id } });
  res.json(documentDto(updated!));
});

// ---------- Media library ----------
const mediaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MEDIA_BYTES, files: 1 } }).single('file');

function mediaMetadata(body: Body) {
  return {
    title: text(body, 'title', { label: 'Title', max: 200 }),
    altText: text(body, 'altText', { label: 'Alt text', max: 500, required: false }),
    caption: text(body, 'caption', { label: 'Caption', max: 1000, required: false }),
    credit: text(body, 'credit', { label: 'Credit', max: 200, required: false }),
  };
}

adminRouter.get('/media', requirePermission('media.manage'), async (_req, res) => {
  const rows = await prisma.mediaAsset.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(mediaAssetDto));
});

async function handleMediaUpload(req: Request, res: Response): Promise<void> {
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const detected = detectMedia(req.file.buffer, req.file.originalname);
  if (!detected) throw new ApiError(400, 'Unsupported media type. Allowed: PNG, JPG, WEBP, GIF, SVG, MP4, WEBM.');
  const fileName = await storeMediaFile(req.file.buffer, detected.ext);
  try {
    const row = await prisma.mediaAsset.create({
      data: {
        title: mediaDisplayName(req.file.originalname),
        file: fileName,
        fileName: mediaDisplayName(req.file.originalname),
        mimeType: detected.mime,
        size: req.file.size,
        kind: detected.kind,
      },
    });
    res.status(201).json(mediaAssetDto(row));
  } catch (error) {
    await removeMediaFile(fileName);
    throw error;
  }
}

adminRouter.post('/media', requirePermission('media.manage'), (req, res, next) => {
  mediaUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Media file must be 25 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'Media upload failed.'));
      return;
    }
    void handleMediaUpload(req, res).catch(next);
  });
});

adminRouter.put('/media/:id', requirePermission('media.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Media id');
  const body = asObject(req.body);
  const row = await prisma.mediaAsset.update({ where: { id }, data: mediaMetadata(body) });
  await audit(res.locals.user, 'media.update', 'media_asset', id);
  res.json(mediaAssetDto(row));
});

adminRouter.delete('/media/:id', requirePermission('media.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Media id');
  const existing = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That media asset no longer exists.');
  await prisma.mediaAsset.delete({ where: { id } });
  await removeMediaFile(existing.file);
  await audit(res.locals.user, 'media.delete', 'media_asset', id);
  res.status(204).end();
});

// ---------- Reports ----------
const REPORT_TYPES = ['six_monthly', 'annual', 'development_plan', 'wdc', 'lga', 'project_progress', 'other'] as const;

function reportData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    type: oneOf(body, 'type', REPORT_TYPES, 'Type'),
    periodStart: dateOnly(body, 'periodStart', 'Period start', { required: true }) ?? new Date(),
    periodEnd: dateOnly(body, 'periodEnd', 'Period end'),
    summaryEn: text(body, 'summaryEn', { label: 'Summary (English)', max: 10_000, required: false }),
    summaryDv: text(body, 'summaryDv', { label: 'Summary (Dhivehi)', max: 10_000, required: false }),
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : false,
    publishedDate: dateOnly(body, 'publishedDate', 'Published date', { required: true }) ?? new Date(),
  };
}

adminRouter.get('/reports', requirePermission('reports.manage'), async (_req, res) => {
  const rows = await prisma.report.findMany({ orderBy: { publishedDate: 'desc' } });
  res.json(rows.map(reportDto));
});

adminRouter.post('/reports', requirePermission('reports.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.report.create({ data: reportData(body) });
  await audit(res.locals.user, 'report.create', 'report', row.id, { titleEn: row.titleEn });
  res.status(201).json(reportDto(row));
});

adminRouter.put('/reports/:id', requirePermission('reports.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Report id');
  const body = asObject(req.body);
  const row = await prisma.report.update({ where: { id }, data: reportData(body) });
  await audit(res.locals.user, 'report.update', 'report', id, { titleEn: row.titleEn });
  res.json(reportDto(row));
});

adminRouter.delete('/reports/:id', requirePermission('reports.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Report id');
  const existing = await prisma.report.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That record no longer exists.');
  await prisma.report.delete({ where: { id } });
  if (existing.file) await removeAttachmentFile(existing.file);
  await audit(res.locals.user, 'report.delete', 'report', id);
  res.status(204).end();
});

async function handleReportFileUpload(req: Request, res: Response): Promise<void> {
  const reportId = uuidParam(req.params.id, 'Report id');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const kind = detectAttachment(req.file.buffer, req.file.originalname, req.file.mimetype);
  if (!kind) throw new ApiError(400, 'Unsupported file type. Allowed: PDF, images, TXT/CSV, Word, Excel, PowerPoint.');
  const report = await prisma.report.findUnique({ where: { id: reportId }, select: { id: true, file: true } });
  if (!report) throw new ApiError(404, 'That report no longer exists.');

  const fileName = await storeAttachmentFile(req.file.buffer, kind.ext);
  try {
    await prisma.report.update({
      where: { id: reportId },
      data: { file: fileName, fileName: attachmentDisplayName(req.file.originalname), mimeType: kind.mime, size: req.file.size },
    });
  } catch (error) {
    await removeAttachmentFile(fileName);
    throw error;
  }
  if (report.file && report.file !== fileName) await removeAttachmentFile(report.file);

  const updated = await prisma.report.findUnique({ where: { id: reportId } });
  if (!updated) throw new ApiError(404, 'That report no longer exists.');
  res.status(201).json(reportDto(updated));
}

adminRouter.post('/reports/:id/file', requirePermission('reports.manage'), (req, res, next) => {
  attachmentUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'File must be 10 MB or smaller.'));
        return;
      }
      next(new ApiError(400, 'File upload failed.'));
      return;
    }
    void handleReportFileUpload(req, res).catch(next);
  });
});

adminRouter.delete('/reports/:id/file', requirePermission('reports.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Report id');
  const report = await prisma.report.findUnique({ where: { id } });
  if (!report) throw new ApiError(404, 'That report no longer exists.');
  if (report.file) {
    await prisma.report.update({ where: { id }, data: { file: null, fileName: null, mimeType: null, size: null } });
    await removeAttachmentFile(report.file);
  }
  const updated = await prisma.report.findUnique({ where: { id } });
  res.json(reportDto(updated!));
});

// ---------- Project progress updates ----------
function projectUpdateData(body: Body) {
  return {
    progress: integer(body, 'progress', 'Progress', { min: 0, max: 100, fallback: 0 }),
    noteEn: text(body, 'noteEn', { label: 'Update note (English)', max: 4000, required: false }),
    noteDv: text(body, 'noteDv', { label: 'Update note (Dhivehi)', max: 4000, required: false }),
    date: dateOnly(body, 'date', 'Update date', { required: true }) ?? new Date(),
  };
}

adminRouter.get('/projects/:id/updates', async (req, res) => {
  const id = uuidParam(req.params.id, 'Project id');
  const rows = await prisma.projectUpdate.findMany({ where: { projectId: id }, orderBy: { date: 'desc' } });
  res.json(rows.map(projectUpdateDto));
});

adminRouter.post('/projects/:id/updates', async (req, res) => {
  const id = uuidParam(req.params.id, 'Project id');
  const body = asObject(req.body);
  const data = projectUpdateData(body);
  const row = await prisma.projectUpdate.create({ data: { projectId: id, ...data } });
  await prisma.project.update({ where: { id }, data: { progress: data.progress } });
  await audit(res.locals.user, 'project_update.create', 'project_update', row.id, { projectId: id });
  res.status(201).json(projectUpdateDto(row));
});

adminRouter.delete('/project-updates/:id', requirePermission('projects.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Project update id');
  await prisma.projectUpdate.delete({ where: { id } });
  await audit(res.locals.user, 'project_update.delete', 'project_update', id);
  res.status(204).end();
});

// ---------- Events ----------
const EVENT_CATEGORIES = ['community', 'cultural', 'sports', 'official', 'workshop', 'other'] as const;

function eventData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 20_000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 20_000, required: false }),
    category: oneOf(body, 'category', EVENT_CATEGORIES, 'Category'),
    eventDate: dateOnly(body, 'eventDate', 'Event date', { required: true }) ?? new Date(),
    startTime: text(body, 'startTime', { label: 'Start time', max: 10, required: false }),
    endTime: text(body, 'endTime', { label: 'End time', max: 10, required: false }),
    location: text(body, 'location', { label: 'Location', max: 200, required: false }),
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : false,
  };
}

adminRouter.get('/events', requirePermission('events.manage'), async (_req, res) => {
  const rows = await prisma.event.findMany({ orderBy: { eventDate: 'desc' } });
  res.json(rows.map(eventDto));
});

adminRouter.post('/events', requirePermission('events.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.event.create({ data: eventData(body) });
  await audit(res.locals.user, 'event.create', 'event', row.id, { titleEn: row.titleEn });
  res.status(201).json(eventDto(row));
});

adminRouter.put('/events/:id', requirePermission('events.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Event id');
  const body = asObject(req.body);
  const row = await prisma.event.update({ where: { id }, data: eventData(body) });
  await audit(res.locals.user, 'event.update', 'event', id, { titleEn: row.titleEn });
  res.json(eventDto(row));
});

adminRouter.delete('/events/:id', requirePermission('events.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Event id');
  await prisma.event.delete({ where: { id } });
  await audit(res.locals.user, 'event.delete', 'event', id);
  res.status(204).end();
});

// ---------- Page heroes ----------
const HERO_PAGES = ['home', 'about', 'publications', 'announcements', 'projects', 'council', 'committees', 'sittings', 'resolutions', 'news', 'documents', 'reports', 'events', 'services', 'galleries'] as const;
const HERO_MODES = ['none', 'image', 'video'] as const;
const HERO_HEIGHTS = ['default', 'medium', 'tall'] as const;
const VIDEO_URL_PATTERN = /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?|embed\/|live\/|shorts\/)|youtu\.be\/|(?:www\.|player\.)?vimeo\.com\/|[^\s?#]+\.(?:mp4|webm)(?:[?#]|$))/i;

function hexColor(body: Body, key: string, label: string): string {
  const value = text(body, key, { label, max: 7, required: false });
  if (value && !/^#[0-9a-f]{6}$/i.test(value)) throw new ApiError(400, `${label} is not a valid colour.`);
  return value;
}

async function heroData(body: Body) {
  const mode = oneOf(body, 'mode', HERO_MODES, 'Media mode');
  const videoUrl = text(body, 'videoUrl', { label: 'Video URL', max: 500, required: false });
  const mediaAssetId = body.mediaAssetId ? uuidParam(body.mediaAssetId, 'Media id') : null;

  if (mode === 'image') {
    const asset = mediaAssetId ? await prisma.mediaAsset.findUnique({ where: { id: mediaAssetId } }) : null;
    if (asset?.kind !== 'image') throw new ApiError(400, 'Choose an image from the media library.');
  }
  if (mode === 'video' && !VIDEO_URL_PATTERN.test(videoUrl)) {
    throw new ApiError(400, 'Enter a YouTube, Vimeo, MP4 or WEBM address starting with https://.');
  }

  return {
    mode,
    mediaAssetId: mode === 'image' ? mediaAssetId : null,
    videoUrl: mode === 'video' ? videoUrl : '',
    height: oneOf(body, 'height', HERO_HEIGHTS, 'Height'),
    background: hexColor(body, 'background', 'Background'),
    textColor: hexColor(body, 'textColor', 'Text colour'),
    overlayColor: hexColor(body, 'overlayColor', 'Overlay colour'),
    overlayOpacity: integer(body, 'overlayOpacity', 'Overlay opacity', { min: 0, max: 100, fallback: 65 }),
    focalX: integer(body, 'focalX', 'Focal point', { min: 0, max: 100, fallback: 50 }),
    focalY: integer(body, 'focalY', 'Focal point', { min: 0, max: 100, fallback: 50 }),
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 200, required: false }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 200, required: false }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 600, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 600, required: false }),
  };
}

adminRouter.use('/heroes', requirePermission('branding.manage'));

adminRouter.get('/heroes', async (_req, res) => {
  const rows = await prisma.pageHero.findMany({ include: { mediaAsset: true } });
  res.json(rows.map(pageHeroDto));
});

adminRouter.put('/heroes/:page', async (req, res) => {
  const page = oneOf(req.params, 'page', HERO_PAGES, 'Page');
  const data = await heroData(asObject(req.body));
  const row = await prisma.pageHero.upsert({ where: { page }, create: { page, ...data }, update: data, include: { mediaAsset: true } });
  await audit(res.locals.user, 'hero.update', 'page_hero', null, { page });
  res.json(pageHeroDto(row));
});

adminRouter.delete('/heroes/:page', async (req, res) => {
  const page = oneOf(req.params, 'page', HERO_PAGES, 'Page');
  await prisma.pageHero.deleteMany({ where: { page } });
  await audit(res.locals.user, 'hero.reset', 'page_hero', null, { page });
  res.status(204).end();
});

// ---------- Galleries ----------
const GALLERY_INCLUDE = {
  items: { include: { mediaAsset: true }, orderBy: { sortOrder: 'asc' } },
} as const;

function galleryData(body: Body) {
  return {
    titleEn: text(body, 'titleEn', { label: 'Title (English)', max: 300 }),
    titleDv: text(body, 'titleDv', { label: 'Title (Dhivehi)', max: 300 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    eventId: body.eventId === null || body.eventId === undefined || body.eventId === '' ? null : uuidParam(body.eventId, 'Event id'),
    date: dateOnly(body, 'date', 'Date', { required: true }) ?? new Date(),
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : false,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

// Items are saved as a whole list; their array position is the display order.
function galleryItemsData(body: Body) {
  if (!Array.isArray(body.items)) throw new ApiError(400, 'Gallery items must be a list.');
  if (body.items.length > 200) throw new ApiError(400, 'A gallery can have at most 200 items.');
  return body.items.map((raw: unknown, index: number) => {
    const item = asObject(raw);
    return {
      mediaAssetId: uuidParam(item.mediaAssetId, 'Media id'),
      captionEn: text(item, 'captionEn', { label: 'Caption (English)', max: 1000, required: false }),
      captionDv: text(item, 'captionDv', { label: 'Caption (Dhivehi)', max: 1000, required: false }),
      altText: text(item, 'altText', { label: 'Alt text', max: 500, required: false }),
      sortOrder: index,
    };
  });
}

adminRouter.get('/galleries', requirePermission('galleries.manage'), async (_req, res) => {
  const rows = await prisma.gallery.findMany({ orderBy: { date: 'desc' }, include: GALLERY_INCLUDE });
  res.json(rows.map(galleryDto));
});

adminRouter.post('/galleries', requirePermission('galleries.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.gallery.create({
    data: { ...galleryData(body), items: { create: galleryItemsData(body) } },
    include: GALLERY_INCLUDE,
  });
  await audit(res.locals.user, 'gallery.create', 'gallery', row.id, { titleEn: row.titleEn });
  res.status(201).json(galleryDto(row));
});

adminRouter.put('/galleries/:id', requirePermission('galleries.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Gallery id');
  const body = asObject(req.body);
  const row = await prisma.gallery.update({
    where: { id },
    data: { ...galleryData(body), items: { deleteMany: {}, create: galleryItemsData(body) } },
    include: GALLERY_INCLUDE,
  });
  await audit(res.locals.user, 'gallery.update', 'gallery', id, { titleEn: row.titleEn });
  res.json(galleryDto(row));
});

adminRouter.delete('/galleries/:id', requirePermission('galleries.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Gallery id');
  await prisma.gallery.delete({ where: { id } });
  await audit(res.locals.user, 'gallery.delete', 'gallery', id);
  res.status(204).end();
});

// ---------- Public services ----------
function serviceData(body: Body) {
  return {
    nameEn: text(body, 'nameEn', { label: 'Service name (English)', max: 200 }),
    nameDv: text(body, 'nameDv', { label: 'Service name (Dhivehi)', max: 200 }),
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 4000, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 4000, required: false }),
    eligibilityEn: text(body, 'eligibilityEn', { label: 'Eligibility (English)', max: 4000, required: false }),
    eligibilityDv: text(body, 'eligibilityDv', { label: 'Eligibility (Dhivehi)', max: 4000, required: false }),
    requiredDocumentsEn: text(body, 'requiredDocumentsEn', { label: 'Required documents (English)', max: 4000, required: false }),
    requiredDocumentsDv: text(body, 'requiredDocumentsDv', { label: 'Required documents (Dhivehi)', max: 4000, required: false }),
    procedureEn: text(body, 'procedureEn', { label: 'Procedure (English)', max: 4000, required: false }),
    procedureDv: text(body, 'procedureDv', { label: 'Procedure (Dhivehi)', max: 4000, required: false }),
    feesEn: text(body, 'feesEn', { label: 'Fees (English)', max: 2000, required: false }),
    feesDv: text(body, 'feesDv', { label: 'Fees (Dhivehi)', max: 2000, required: false }),
    processingTimeEn: text(body, 'processingTimeEn', { label: 'Processing time (English)', max: 500, required: false }),
    processingTimeDv: text(body, 'processingTimeDv', { label: 'Processing time (Dhivehi)', max: 500, required: false }),
    departmentEn: text(body, 'departmentEn', { label: 'Department (English)', max: 200, required: false }),
    departmentDv: text(body, 'departmentDv', { label: 'Department (Dhivehi)', max: 200, required: false }),
    contactEmail: text(body, 'contactEmail', { label: 'Contact email', max: 200, required: false }),
    contactPhone: text(body, 'contactPhone', { label: 'Contact phone', max: 80, required: false }),
    onlineUrl: body.onlineUrl ? navHref(body.onlineUrl) : '',
    isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : false,
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
  };
}

adminRouter.get('/services', requirePermission('services.manage'), async (_req, res) => {
  const rows = await prisma.service.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  res.json(rows.map(serviceDto));
});

adminRouter.post('/services', requirePermission('services.manage'), async (req, res) => {
  const body = asObject(req.body);
  const row = await prisma.service.create({ data: serviceData(body) });
  await audit(res.locals.user, 'service.create', 'service', row.id, { nameEn: row.nameEn });
  res.status(201).json(serviceDto(row));
});

adminRouter.put('/services/:id', requirePermission('services.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Service id');
  const body = asObject(req.body);
  const row = await prisma.service.update({ where: { id }, data: serviceData(body) });
  await audit(res.locals.user, 'service.update', 'service', id, { nameEn: row.nameEn });
  res.json(serviceDto(row));
});

adminRouter.delete('/services/:id', requirePermission('services.manage'), async (req, res) => {
  const id = uuidParam(req.params.id, 'Service id');
  await prisma.service.delete({ where: { id } });
  await audit(res.locals.user, 'service.delete', 'service', id);
  res.status(204).end();
});



// ---------- Translation (bring your own key) ----------

function translationSettingsDto(row: { provider: string; apiKey: string; model: string | null } | null) {
  const provider = row && (TRANSLATION_PROVIDERS as readonly string[]).includes(row.provider)
    ? (row.provider as TranslationProvider)
    : 'gemini';
  const key = decryptSecret(row?.apiKey);
  return {
    provider,
    model: row?.model ?? '',
    hasKey: Boolean(row?.apiKey),
    keyHint: key ? key.slice(-4) : null,
    keyUnreadable: Boolean(row?.apiKey) && !key,
    defaultModels: DEFAULT_TRANSLATION_MODELS,
  };
}

adminRouter.get('/translation', requireSuperAdmin, async (_req, res) => {
  const row = await prisma.translationSetting.findUnique({ where: { id: 'default' } });
  res.json(translationSettingsDto(row));
});

adminRouter.put('/translation', requireSuperAdmin, async (req, res) => {
  const body = asObject(req.body);
  const provider = oneOf(body, 'provider', TRANSLATION_PROVIDERS, 'Provider');
  const model = optText(body.model, 'Model', 200);
  const existing = await prisma.translationSetting.findUnique({ where: { id: 'default' } });

  let apiKey = existing?.apiKey ?? '';
  const clearKey = body.clearKey === true;
  if (clearKey) {
    apiKey = '';
  } else if (body.apiKey !== undefined && body.apiKey !== null) {
    if (typeof body.apiKey !== 'string') throw new ApiError(400, 'API key must be text.');
    const key = body.apiKey.trim();
    if (key.length > 0) {
      if (key.length < 8) throw new ApiError(400, 'Enter a valid API key.');
      if (key.length > 600) throw new ApiError(400, 'API key is too long.');
      apiKey = encryptSecret(key);
    }
  }

  const data = { provider, model, apiKey };
  const row = await prisma.translationSetting.upsert({
    where: { id: 'default' },
    create: { id: 'default', ...data },
    update: data,
  });
  await audit(res.locals.user, 'translation.update', 'translation', 'default', {
    provider,
    keyChanged: apiKey !== (existing?.apiKey ?? ''),
  });
  res.json(translationSettingsDto(row));
});

adminRouter.post('/translate', translationRateLimit, async (req, res) => {
  const body = asObject(req.body);
  if (typeof body.text !== 'string') throw new ApiError(400, 'Text to translate is required.');
  const sourceText = body.text.trim();
  if (!sourceText) throw new ApiError(400, 'There is no text to translate.');
  if (sourceText.length > MAX_TRANSLATION_CHARS) {
    throw new ApiError(400, `Text to translate must be ${MAX_TRANSLATION_CHARS} characters or fewer.`);
  }
  const from = oneOf(body, 'from', TRANSLATION_LANGUAGES, 'Source language');
  const to = oneOf(body, 'to', TRANSLATION_LANGUAGES, 'Target language');
  if (from === to) throw new ApiError(400, 'Source and target languages must be different.');

  const row = await prisma.translationSetting.findUnique({ where: { id: 'default' } });
  const apiKey = decryptSecret(row?.apiKey);
  if (!row || !apiKey) {
    throw new ApiError(
      400,
      row?.apiKey
        ? 'The saved translation API key cannot be read. Ask a Super Administrator to enter it again under Admin -> Translation.'
        : 'Translation is not configured. Ask a Super Administrator to add an API key under Admin -> Translation.'
    );
  }
  const provider = (TRANSLATION_PROVIDERS as readonly string[]).includes(row.provider)
    ? (row.provider as TranslationProvider)
    : null;
  if (!provider) {
    throw new ApiError(400, 'The configured translation provider is not supported. Update it under Admin -> Translation.');
  }

  try {
    const translated = await translateText(sourceText, from, to, { provider, apiKey, model: row.model });
    res.json({ text: translated });
  } catch (error) {
    if (error instanceof TranslationError) throw new ApiError(502, error.message);
    throw error;
  }
});
