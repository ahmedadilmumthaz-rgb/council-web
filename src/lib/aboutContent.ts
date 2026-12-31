import type { BilingualText, PageContent } from './types';
import { STRINGS, type StringKey } from './strings';

export const ABOUT_CONFIG_KEY = 'about.sections.config';

export const ABOUT_SECTION_IDS = [
  'intro',
  'island',
  'purpose',
  'responsibilities',
  'council',
  'secretariat',
  'commitment',
  'links',
] as const;

export type AboutSectionId = (typeof ABOUT_SECTION_IDS)[number];

export const ABOUT_SECTION_LABEL_KEYS: Record<AboutSectionId, StringKey> = {
  intro: 'admin.about.section.intro',
  island: 'admin.about.section.island',
  purpose: 'admin.about.section.purpose',
  responsibilities: 'admin.about.section.responsibilities',
  council: 'admin.about.section.council',
  secretariat: 'admin.about.section.secretariat',
  commitment: 'admin.about.section.commitment',
  links: 'admin.about.section.links',
};

export interface AboutLayout {
  order: AboutSectionId[];
  hidden: AboutSectionId[];
}

export const DEFAULT_ABOUT_LAYOUT: AboutLayout = {
  order: [...ABOUT_SECTION_IDS],
  hidden: [],
};

function isSectionId(value: unknown): value is AboutSectionId {
  return typeof value === 'string' && (ABOUT_SECTION_IDS as readonly string[]).includes(value);
}

export function parseAboutLayout(content: PageContent): AboutLayout {
  const raw = aboutRawValue(content, ABOUT_CONFIG_KEY);
  if (!raw) return { order: [...DEFAULT_ABOUT_LAYOUT.order], hidden: [] };
  try {
    const parsed = JSON.parse(raw) as { order?: unknown; hidden?: unknown };
    const order: AboutSectionId[] = [];
    if (Array.isArray(parsed.order)) {
      for (const id of parsed.order) {
        if (isSectionId(id) && !order.includes(id)) order.push(id);
      }
    }
    for (const id of ABOUT_SECTION_IDS) {
      if (!order.includes(id)) order.push(id);
    }
    const hidden = Array.isArray(parsed.hidden) ? parsed.hidden.filter(isSectionId) : [];
    return { order, hidden: [...new Set(hidden)] };
  } catch {
    return { order: [...DEFAULT_ABOUT_LAYOUT.order], hidden: [] };
  }
}

export function serializeAboutLayout(layout: AboutLayout): BilingualText {
  return {
    en: JSON.stringify({ order: layout.order, hidden: layout.hidden }),
    dv: '',
  };
}

/** Reads a non-translated PageText value (image URL, link target, layout config). */
export function aboutRawValue(content: PageContent, key: string): string {
  const entry = content[key];
  return (entry?.en || entry?.dv || '').trim();
}

/** Reads a link target, falling back to its bundled default path. */
export function aboutHref(content: PageContent, key: string): string {
  const stored = aboutRawValue(content, key);
  if (stored) return stored;
  const fallback = STRINGS[key as StringKey];
  return fallback?.en ?? '/about';
}

export const ABOUT_LINK_PAGES: { value: string; label: string }[] = [
  { value: '/about', label: 'About Nellaidhoo Council' },
  { value: '/council', label: 'Council members' },
  { value: '/structure', label: 'Council Secretariat & organisation' },
  { value: '/committees', label: 'Committees' },
  { value: '/publications', label: 'Publications & laws' },
  { value: '/announcements', label: 'Announcements' },
  { value: '/public-notices', label: 'Public notices' },
  { value: '/projects', label: 'Project progress' },
  { value: '/sittings', label: 'Sittings' },
  { value: '/resolutions', label: 'Resolutions' },
  { value: '/news', label: 'News' },
  { value: '/documents', label: 'Documents' },
  { value: '/reports', label: 'Reports' },
  { value: '/events', label: 'Events' },
  { value: '/services', label: 'Services' },
  { value: '/galleries', label: 'Gallery' },
  { value: '/', label: 'Home' },
];
