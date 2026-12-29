// Grouped CMS navigation. Every top-level admin module appears exactly once in
// one of the logical sections below (shown as a left sidebar on desktop and a
// drawer on mobile).

export type AdminTab =
  | 'dashboard'
  | 'publications'
  | 'announcements'
  | 'notices'
  | 'projects'
  | 'forms'
  | 'home'
  | 'about'
  | 'branding'
  | 'nav'
  | 'fonts'
  | 'users'
  | 'audit'
  | 'people'
  | 'structure'
  | 'terms'
  | 'committees'
  | 'sittings'
  | 'resolutions'
  | 'news'
  | 'social'
  | 'documents'
  | 'media'
  | 'reports'
  | 'events'
  | 'services'
  | 'galleries'
  | 'review'
  | 'hero'
  | 'translation'
  | 'backup'
  | 'statistics';

export interface AdminNavItem {
  value: AdminTab;
  permission?: string;
  anyPermission?: string[];
  superAdmin?: boolean;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'content',
    label: 'Content',
    items: [
      { value: 'publications', permission: 'publications.manage' },
      { value: 'announcements', permission: 'announcements.manage' },
      { value: 'notices', permission: 'announcements.manage' },
      { value: 'news', permission: 'news.manage' },
      { value: 'events', permission: 'events.manage' },
      { value: 'galleries', permission: 'galleries.manage' },
      { value: 'media', permission: 'media.manage' },
    ],
  },
  {
    id: 'governance',
    label: 'Council & Governance',
    items: [
      { value: 'people', permission: 'people.manage' },
      { value: 'committees', permission: 'committees.manage' },
      { value: 'terms', permission: 'people.manage' },
      { value: 'structure', anyPermission: ['people.manage', 'content.publish'] },
      { value: 'sittings', permission: 'sittings.manage' },
      { value: 'resolutions', permission: 'resolutions.manage' },
    ],
  },
  {
    id: 'public',
    label: 'Public Information',
    items: [
      { value: 'documents', permission: 'documents.manage' },
      { value: 'reports', permission: 'reports.manage' },
      { value: 'services', permission: 'services.manage' },
      { value: 'forms', permission: 'forms.manage' },
      { value: 'projects', permission: 'projects.manage' },
      { value: 'statistics', permission: 'pages.manage' },
    ],
  },
  {
    id: 'website',
    label: 'Website',
    items: [
      { value: 'home', permission: 'pages.manage' },
      { value: 'about', permission: 'pages.manage' },
      { value: 'nav', permission: 'nav.manage' },
      { value: 'hero', permission: 'branding.manage' },
      { value: 'fonts', permission: 'fonts.manage' },
      { value: 'social', permission: 'branding.manage' },
      { value: 'branding', permission: 'branding.manage' },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      { value: 'users', permission: 'users.manage' },
      { value: 'review', permission: 'content.publish' },
      { value: 'translation', superAdmin: true },
      { value: 'audit', permission: 'audit.view' },
      { value: 'backup', superAdmin: true },
    ],
  },
];

export function canSeeAdminItem(item: AdminNavItem, permissions: string[], isSuperAdmin: boolean): boolean {
  if (item.superAdmin && !isSuperAdmin) return false;
  if (item.permission && !permissions.includes(item.permission)) return false;
  if (item.anyPermission && !item.anyPermission.some((permission) => permissions.includes(permission))) return false;
  return true;
}
