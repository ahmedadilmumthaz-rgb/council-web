import { prisma } from './prisma';

const DEFAULT_NAV_ITEMS = [
  { key: 'home', href: '#/home', labelEn: 'Home', labelDv: 'މައި ޞަފްޙާ', sortOrder: 10 },
  { key: 'publications', href: '#/publications', labelEn: 'Publications', labelDv: 'ޕަބްލިކޭޝަން', sortOrder: 20 },
  { key: 'announcements', href: '#/announcements', labelEn: 'Announcements', labelDv: 'އިޢުލާންތައް', sortOrder: 30 },
  { key: 'public-notices', href: '#/public-notices', labelEn: 'Public notices', labelDv: 'ޢާންމު ނޯޓިސް', sortOrder: 35 },
  { key: 'projects', href: '#/projects', labelEn: 'Project Progress', labelDv: 'މަޝްރޫޢުތަކުގެ ކުރިއެރުން', sortOrder: 40 },
  { key: 'council', href: '#/council', labelEn: 'Council', labelDv: 'ކައުންސިލް', sortOrder: 50 },
  { key: 'structure', href: '#/structure', labelEn: 'Organisation', labelDv: 'އޮނިގަނޑު', sortOrder: 55 },
  { key: 'committees', href: '#/committees', labelEn: 'Committees', labelDv: 'ކޮމިޓީތައް', sortOrder: 60 },
  { key: 'sittings', href: '#/sittings', labelEn: 'Sittings', labelDv: 'ޖަލްސާތައް', sortOrder: 70 },
  { key: 'resolutions', href: '#/resolutions', labelEn: 'Resolutions', labelDv: 'ޤަރާރުތައް', sortOrder: 80 },
  { key: 'news', href: '#/news', labelEn: 'News', labelDv: 'ޚަބަރު', sortOrder: 90 },
  { key: 'documents', href: '#/documents', labelEn: 'Documents', labelDv: 'ޑޮކިއުމެންޓްތައް', sortOrder: 100 },
  { key: 'reports', href: '#/reports', labelEn: 'Reports', labelDv: 'ރިޕޯޓްތައް', sortOrder: 105 },
  { key: 'events', href: '#/events', labelEn: 'Events', labelDv: 'އިވެންޓްތައް', sortOrder: 107 },
  { key: 'services', href: '#/services', labelEn: 'Services', labelDv: 'ޚިދުމަތްތައް', sortOrder: 108 },
  { key: 'galleries', href: '#/galleries', labelEn: 'Gallery', labelDv: 'ގެލަރީ', sortOrder: 109 },
  { key: 'about', href: '#/about', labelEn: 'About', labelDv: 'އޮފީހާ ބެހޭ', sortOrder: 110 },
];

/**
 * Seeds the default navigation menu (idempotent, keyed by `key`). Existing
 * items are never overwritten, so user edits to the menu persist across
 * restarts.
 */
export async function ensureNavItems(): Promise<void> {
  for (const item of DEFAULT_NAV_ITEMS) {
    await prisma.navItem.upsert({
      where: { key: item.key },
      update: {},
      create: {
        key: item.key,
        labelEn: item.labelEn,
        labelDv: item.labelDv,
        href: item.href,
        external: false,
        isGroup: false,
        parentId: null,
        visible: true,
        sortOrder: item.sortOrder,
      },
    });
  }
}
