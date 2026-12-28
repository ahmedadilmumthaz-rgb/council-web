import { env } from './env';
import { hashPassword } from './auth';
import { prisma } from './prisma';

export const PERMISSIONS = [
  { key: 'publications.manage', description: 'Create, edit and delete publications.' },
  { key: 'projects.manage', description: 'Create, edit and delete projects and milestones.' },
  { key: 'announcements.manage', description: 'Create, edit and delete announcements.' },
  { key: 'forms.manage', description: 'Manage form templates, forms and submissions.' },
  { key: 'pages.manage', description: 'Edit Home and About page copy.' },
  { key: 'branding.manage', description: 'Edit site branding, logo and colors.' },
  { key: 'nav.manage', description: 'Manage navigation links.' },
  { key: 'fonts.manage', description: 'Manage brand fonts and typography.' },
  { key: 'people.manage', description: 'Manage people, terms and appointments.' },
  { key: 'committees.manage', description: 'Manage committees and their members.' },
  { key: 'sittings.manage', description: 'Manage Council and WDC sittings, agenda and attendance.' },
  { key: 'resolutions.manage', description: 'Manage decisions and resolutions.' },
  { key: 'news.manage', description: 'Create, edit and publish news articles.' },
  { key: 'documents.manage', description: 'Manage the central document repository.' },
  { key: 'media.manage', description: 'Upload and manage the media library.' },
  { key: 'reports.manage', description: 'Manage reports and the transparency centre.' },
  { key: 'events.manage', description: 'Create, edit and publish events.' },
  { key: 'services.manage', description: 'Manage the public services directory.' },
  { key: 'galleries.manage', description: 'Manage photo galleries.' },
  { key: 'content.publish', description: 'Review, approve and publish submitted content.' },
  { key: 'council.approve', description: 'Approve Council sittings, minutes and resolutions.' },
  { key: 'wdc.approve', description: 'Approve WDC sittings, minutes and resolutions.' },
  { key: 'users.manage', description: 'Manage administrative users and roles.' },
  { key: 'audit.view', description: 'View the audit log.' },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]['key'];

const CONTENT_EDITOR_PERMISSIONS: PermissionKey[] = [
  'publications.manage',
  'projects.manage',
  'announcements.manage',
  'forms.manage',
  'pages.manage',
  'branding.manage',
  'nav.manage',
  'fonts.manage',
  'media.manage',
];

const REVIEWED_CONTENT_PERMISSIONS: PermissionKey[] = [
  'news.manage',
  'events.manage',
  'services.manage',
  'galleries.manage',
  'reports.manage',
  'media.manage',
];

export const DEFAULT_ROLES: { key: string; name: string; description: string; permissions: PermissionKey[] }[] = [
  {
    key: 'SUPER_ADMIN',
    name: 'Super Administrator',
    description: 'Full access to every module.',
    permissions: PERMISSIONS.map((p) => p.key),
  },
  {
    key: 'CONTENT_EDITOR',
    name: 'Content Editor',
    description: 'Manage public content, settings and navigation.',
    permissions: CONTENT_EDITOR_PERMISSIONS,
  },
  {
    key: 'CONTENT_AUTHOR',
    name: 'Content Author',
    description: 'Draft news, events, services, galleries and reports, and submit them for review.',
    permissions: REVIEWED_CONTENT_PERMISSIONS,
  },
  {
    key: 'CONTENT_REVIEWER',
    name: 'Content Reviewer',
    description: 'Edit, review and publish news, events, services, galleries and reports.',
    permissions: [...REVIEWED_CONTENT_PERMISSIONS, 'content.publish'],
  },
  {
    key: 'COUNCIL_SECRETARIAT',
    name: 'Council Secretariat',
    description: 'Prepare sittings, minutes and resolutions, and submit them for approval.',
    permissions: ['sittings.manage', 'resolutions.manage'],
  },
  {
    key: 'COUNCIL_APPROVER',
    name: 'Council Approver',
    description: 'Review, approve and publish Council sittings, minutes and resolutions.',
    permissions: ['sittings.manage', 'resolutions.manage', 'content.publish', 'council.approve'],
  },
  {
    key: 'WDC_APPROVER',
    name: 'WDC Approver',
    description: 'Review, approve and publish WDC sittings, minutes and resolutions.',
    permissions: ['sittings.manage', 'resolutions.manage', 'content.publish', 'wdc.approve'],
  },
  {
    key: 'VIEWER',
    name: 'Viewer',
    description: 'Read-only access to the administration area.',
    permissions: [],
  },
];

/**
 * Idempotently seeds the permission catalogue, default roles and a bootstrap
 * super-admin user (username "admin", password from ADMIN_PASSWORD). Safe to
 * run on every startup.
 */
export async function ensureRolesAndAdmin(): Promise<void> {
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { description: p.description },
      create: { key: p.key, description: p.description },
    });
  }

  for (const r of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: { key: r.key },
      update: { name: r.name, description: r.description },
      create: { key: r.key, name: r.name, description: r.description, isSystem: true },
    });

    const perms = await prisma.permission.findMany({ where: { key: { in: r.permissions } } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (perms.length > 0) {
      await prisma.rolePermission.createMany({
        data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
      });
    }
  }

  if (env.adminPassword) {
    const superRole = await prisma.role.findUnique({ where: { key: 'SUPER_ADMIN' } });
    const existing = await prisma.user.findUnique({ where: { username: 'admin' } });
    if (!existing && superRole) {
      await prisma.user.create({
        data: {
          username: 'admin',
          passwordHash: hashPassword(env.adminPassword),
          displayName: 'Administrator',
          roleId: superRole.id,
          isActive: true,
        },
      });
    }
  }
}
