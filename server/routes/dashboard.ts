import { Router } from 'express';
import type { AuthedUser } from '../auth';
import { prisma } from '../prisma';
import { getTranslationCoverage } from '../translation-coverage';

export const dashboardRouter = Router();

// Landing dashboard for the CMS: live counts, recent audit activity (for users
// allowed to see the audit log) and translation coverage.
dashboardRouter.get('/', async (_req, res) => {
  const user = res.locals.user as AuthedUser;
  const [
    publications,
    announcements,
    projects,
    pendingReviews,
    news,
    documents,
    reports,
    events,
    services,
    people,
    media,
    galleries,
    coverage,
  ] = await Promise.all([
    prisma.publication.count({ where: { status: { not: 'draft' } } }),
    prisma.announcement.count(),
    prisma.project.count({ where: { status: { not: 'completed' } } }),
    prisma.workflowState.count({ where: { status: 'submitted' } }),
    prisma.newsArticle.count({ where: { isPublished: true } }),
    prisma.document.count({ where: { visibility: 'public' } }),
    prisma.report.count({ where: { isPublished: true } }),
    prisma.event.count({ where: { isPublished: true } }),
    prisma.service.count({ where: { isPublished: true } }),
    prisma.person.count({ where: { isActive: true } }),
    prisma.mediaAsset.count(),
    prisma.gallery.count({ where: { isPublished: true } }),
    getTranslationCoverage(),
  ]);

  const canViewAudit = user.permissions.includes('audit.view');
  const recentActivity = canViewAudit
    ? (
        await prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { user: { select: { username: true } } },
        })
      ).map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        username: row.user?.username ?? 'system',
        createdAt: row.createdAt.toISOString(),
      }))
    : [];

  res.json({
    stats: {
      publications,
      announcements,
      projects,
      pendingReviews,
      news,
      documents,
      reports,
      events,
      services,
      people,
      media,
      galleries,
    },
    recentActivity,
    canViewAudit,
    coverage,
  });
});

dashboardRouter.get('/translation-coverage', async (_req, res) => {
  res.json(await getTranslationCoverage());
});
