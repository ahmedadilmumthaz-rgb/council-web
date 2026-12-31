import { Router } from 'express';
import { submissionRateLimit } from '../auth';
import { prisma } from '../prisma';
import { announcementDto, committeeDto, documentDto, eventDto, galleryDto, islandStatDto, milestoneDto, newsArticleDto, pageHeroDto, pageTextsDto, personDto, projectDto, publicationDto, publicRegistrationFormDto, reportDto, resolutionDto, serviceDto, siteSettingsDto, sittingDto, termDto } from '../serialize';
import { publicStructurePayload } from '../organisation';
import { buildHeadMetaForPath } from '../share';
import { parseFormFields, validateSubmissionAnswers, isFormOpen } from '../forms';
import { ApiError, asObject } from '../validation';

export const publicRouter = Router();

publicRouter.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

publicRouter.get('/settings', async (_req, res) => {
  const [row, nav, fonts, fontStyles, socialLinks] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { id: 'site' } }),
    prisma.navItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.siteFont.findMany(),
    prisma.fontStyle.findMany(),
    prisma.socialLink.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
  ]);
  res.json(siteSettingsDto(row, nav, fonts, fontStyles, socialLinks));
});

// Island statistic cards shown below the Home hero.
publicRouter.get('/home-stats', async (_req, res) => {
  const rows = await prisma.islandStat.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  res.json(rows.map(islandStatDto));
});

publicRouter.get('/heroes', async (_req, res) => {
  const rows = await prisma.pageHero.findMany({ include: { mediaAsset: true } });
  res.json(rows.map(pageHeroDto));
});

publicRouter.get('/pages', async (_req, res) => {
  const rows = await prisma.pageText.findMany({ orderBy: [{ page: 'asc' }, { key: 'asc' }] });
  res.json(pageTextsDto(rows));
});

publicRouter.get('/publications', async (_req, res) => {
  const rows = await prisma.publication.findMany({
    where: { status: { not: 'draft' } },
    orderBy: { publishedDate: 'desc' },
    include: { attachments: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
  });
  res.json(rows.map(publicationDto));
});

publicRouter.get('/announcements', async (_req, res) => {
  const rows = await prisma.announcement.findMany({
    orderBy: { publishedDate: 'desc' },
    include: { attachments: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
  });
  res.json(rows.map(announcementDto));
});

publicRouter.get('/announcements/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.announcement.findUnique({
    where: { id },
    include: { attachments: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
  });
  if (!row) throw new ApiError(404, 'Announcement not found.');
  res.json(announcementDto(row));
});

publicRouter.get('/projects', async (_req, res) => {
  const rows = await prisma.project.findMany({
    orderBy: { awardDate: 'desc' },
    include: { coverMedia: true },
  });
  res.json(rows.map(projectDto));
});

publicRouter.get('/milestones', async (_req, res) => {
  const rows = await prisma.milestone.findMany({
    orderBy: [{ sortOrder: 'asc' }, { dueDate: 'asc' }],
    include: {
      images: {
        include: { mediaAsset: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });
  res.json(rows.map(milestoneDto));
});

publicRouter.get('/people', async (_req, res) => {
  const rows = await prisma.person.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    include: { appointments: { include: { term: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
  });
  res.json(rows.map(personDto));
});

publicRouter.get('/terms', async (_req, res) => {
  const rows = await prisma.term.findMany({ orderBy: [{ body: 'asc' }, { startDate: 'desc' }] });
  res.json(rows.map(termDto));
});

publicRouter.get('/committees', async (_req, res) => {
  const rows = await prisma.committee.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: { members: { include: { person: true }, orderBy: [{ sortOrder: 'asc' }] } },
  });
  res.json(rows.map(committeeDto));
});

publicRouter.get('/sittings', async (req, res) => {
  const body = req.query.body === 'council' || req.query.body === 'wdc' ? req.query.body : undefined;
  const rows = await prisma.sitting.findMany({
    where: { isPublic: true, ...(body ? { body } : {}) },
    orderBy: { date: 'desc' },
  });
  res.json(rows.map(sittingDto));
});

publicRouter.get('/sittings/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.sitting.findUnique({
    where: { id },
    include: {
      agendaItems: { where: { isPublic: true }, include: { responsiblePerson: true }, orderBy: [{ sortOrder: 'asc' }] },
      attendance: { include: { person: true } },
      presidingPerson: true,
      attachments: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
    },
  });
  if (!row || !row.isPublic) throw new ApiError(404, 'Sitting not found.');
  // Agenda notes and attendance remarks are for staff only.
  const dto = sittingDto(row);
  res.json({
    ...dto,
    agendaItems: dto.agendaItems.map((item) => ({ ...item, notes: '' })),
    attendance: dto.attendance.map((entry) => ({ ...entry, remarks: '' })),
  });
});

// Public organisation chart: only the latest published and approved version.
publicRouter.get('/structure', async (_req, res) => {
  res.json(await publicStructurePayload());
});

// Head metadata for link previews (used by the SPA to keep the tab title and
// meta tags in sync, and by the Cloudflare Pages middleware).
publicRouter.get('/share-meta', async (req, res) => {
  const path = typeof req.query.path === 'string' ? req.query.path.slice(0, 500) : '/';
  const host = req.get('host') ?? 'localhost';
  const origin = /^[a-z0-9.\-:[\]]+$/i.test(host) ? `${req.protocol}://${host}` : 'http://localhost';
  const row = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
  const meta = await buildHeadMetaForPath(row, origin, path);
  res.json(
    meta ?? {
      title: null,
      description: null,
      siteName: null,
      imageUrl: null,
      url: `${origin}/`,
      themeColor: null,
      faviconHref: null,
      faviconType: null,
      locale: null,
    }
  );
});

publicRouter.get('/resolutions', async (_req, res) => {
  const rows = await prisma.resolution.findMany({ where: { isPublic: true }, orderBy: { decisionDate: 'desc' } });
  res.json(rows.map(resolutionDto));
});

publicRouter.get('/resolutions/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.resolution.findUnique({
    where: { id },
    include: { updates: { orderBy: [{ date: 'desc' }] } },
  });
  if (!row || !row.isPublic) throw new ApiError(404, 'Resolution not found.');
  res.json(resolutionDto(row));
});

publicRouter.get('/news', async (_req, res) => {
  const rows = await prisma.newsArticle.findMany({
    where: { isPublished: true },
    orderBy: { publishedDate: 'desc' },
  });
  res.json(rows.map(newsArticleDto));
});

publicRouter.get('/news/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.newsArticle.findUnique({ where: { id } });
  if (!row || !row.isPublished) throw new ApiError(404, 'News article not found.');
  res.json(newsArticleDto(row));
});

publicRouter.get('/documents', async (_req, res) => {
  const rows = await prisma.document.findMany({
    where: { visibility: 'public' },
    orderBy: { documentDate: 'desc' },
  });
  res.json(rows.map(documentDto));
});

publicRouter.get('/documents/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.document.findUnique({ where: { id } });
  if (!row || row.visibility !== 'public') throw new ApiError(404, 'Document not found.');
  res.json(documentDto(row));
});

publicRouter.get('/reports', async (_req, res) => {
  const rows = await prisma.report.findMany({
    where: { isPublished: true },
    orderBy: { publishedDate: 'desc' },
  });
  res.json(rows.map(reportDto));
});

publicRouter.get('/reports/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.report.findUnique({ where: { id } });
  if (!row || !row.isPublished) throw new ApiError(404, 'Report not found.');
  res.json(reportDto(row));
});

publicRouter.get('/events', async (_req, res) => {
  const rows = await prisma.event.findMany({
    where: { isPublished: true },
    orderBy: { eventDate: 'desc' },
  });
  res.json(rows.map(eventDto));
});

publicRouter.get('/events/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.event.findUnique({ where: { id } });
  if (!row || !row.isPublished) throw new ApiError(404, 'Event not found.');
  res.json(eventDto(row));
});

publicRouter.get('/services', async (_req, res) => {
  const rows = await prisma.service.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  res.json(rows.map(serviceDto));
});

publicRouter.get('/services/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.service.findUnique({ where: { id } });
  if (!row || !row.isPublished) throw new ApiError(404, 'Service not found.');
  res.json(serviceDto(row));
});

publicRouter.get('/galleries', async (_req, res) => {
  const rows = await prisma.gallery.findMany({
    where: { isPublished: true },
    orderBy: [{ date: 'desc' }, { sortOrder: 'asc' }],
    include: {
      items: { include: { mediaAsset: true }, orderBy: [{ sortOrder: 'asc' }] },
      event: { select: { isPublished: true } },
    },
  });
  // Never link to an event the public cannot open.
  res.json(rows.map((row) => galleryDto({ ...row, eventId: row.event?.isPublished ? row.eventId : null })));
});

publicRouter.get('/galleries/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.gallery.findUnique({
    where: { id },
    include: {
      items: { include: { mediaAsset: true }, orderBy: [{ sortOrder: 'asc' }] },
      event: { select: { isPublished: true } },
    },
  });
  if (!row || !row.isPublished) throw new ApiError(404, 'Gallery not found.');
  res.json(galleryDto({ ...row, eventId: row.event?.isPublished ? row.eventId : null }));
});

// Open registration forms for a publication (draft/closed/expired are hidden).
publicRouter.get('/publications/:id/forms', async (req, res) => {
  const id = String(req.params.id);
  const rows = await prisma.registrationForm.findMany({
    where: { publicationId: id },
    orderBy: [{ createdAt: 'asc' }],
  });
  const openRows = rows.filter((row) => isFormOpen(row.status, row.deadline));
  res.json(openRows.map(publicRegistrationFormDto));
});

// Open registration forms for an announcement (draft/closed/expired are hidden).
publicRouter.get('/announcements/:id/forms', async (req, res) => {
  const id = String(req.params.id);
  const rows = await prisma.registrationForm.findMany({
    where: { announcementId: id },
    orderBy: [{ createdAt: 'asc' }],
  });
  const openRows = rows.filter((row) => isFormOpen(row.status, row.deadline));
  res.json(openRows.map(publicRegistrationFormDto));
});

publicRouter.get('/forms/:id', async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.registrationForm.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'Form not found.');
  // Expose the form only when it is open to the public.
  if (!isFormOpen(row.status, row.deadline)) throw new ApiError(404, 'Form not found.');
  res.json(publicRegistrationFormDto(row));
});

publicRouter.post('/forms/:id/submissions', submissionRateLimit, async (req, res) => {
  const id = String(req.params.id);
  const row = await prisma.registrationForm.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'Form not found.');
  if (!isFormOpen(row.status, row.deadline)) {
    throw new ApiError(400, 'This form is not accepting responses right now.');
  }
  const body = asObject(req.body);
  const answers = validateSubmissionAnswers(parseFormFields(row.fields), body.answers);
  await prisma.formSubmission.create({ data: { formId: id, answers } });
  res.status(201).json({ ok: true });
});
