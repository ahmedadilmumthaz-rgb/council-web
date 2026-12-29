// Per-page link previews for social media / messaging apps. Looks up the
// public content for a clean path (e.g. /announcements/<id>) and builds the
// title as "<Content type> - <title>" in the configured sharing language.
// Only published/public content is ever looked up here.

import { prisma } from './prisma';
import { mediaUrl } from './media';
import { STRINGS, type StringKey } from '../src/lib/strings';
import {
  buildHeadMeta,
  pickLanguage,
  shareLanguageOf,
  type HeadMeta,
  type SiteMetaRow,
  type ShareLanguage,
} from './meta';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Where the Dhivehi label comes from (existing translations in strings.ts).
const SECTION_STRING_KEYS: Record<string, StringKey> = {
  publications: 'pubs.title',
  announcements: 'announcements.title',
  'public-notices': 'notices.title',
  projects: 'projects.title',
  about: 'about.title',
  council: 'council.title',
  structure: 'structure.title',
  committees: 'committees.title',
  sittings: 'sittings.title',
  resolutions: 'resolutions.title',
  news: 'news.title',
  documents: 'documents.title',
  reports: 'reports.title',
  events: 'events.title',
  services: 'services.title',
  galleries: 'galleries.title',
};

// Concise English content-type labels used as the share title prefix.
const SECTION_LABEL_EN: Record<string, string> = {
  publications: 'Publications',
  announcements: 'Announcements',
  'public-notices': 'Public notices',
  projects: 'Projects',
  about: 'About',
  council: 'Council',
  structure: 'Organisation structure',
  committees: 'Committees',
  sittings: 'Sittings',
  resolutions: 'Resolutions',
  news: 'News',
  documents: 'Documents',
  reports: 'Reports',
  events: 'Events',
  services: 'Services',
  galleries: 'Gallery',
};

const DETAIL_ID_PREFIX: Record<string, string> = {
  publications: 'publication',
  announcements: 'announcement',
  sittings: 'sitting',
  resolutions: 'resolution',
  news: 'news',
  events: 'event',
  services: 'service',
  galleries: 'gallery',
  reports: 'report',
};

function sectionLabel(base: string, lang: ShareLanguage): string {
  if (lang === 'en') return SECTION_LABEL_EN[base] ?? base;
  const key = SECTION_STRING_KEYS[base];
  return key ? STRINGS[key].dv || STRINGS[key].en : SECTION_LABEL_EN[base] ?? base;
}

function normalizePath(rawPath: string): string {
  let path = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path if it is not valid percent-encoding.
  }
  path = path.replace(/\/+$/, '') || '/';
  if (path === '/index.html') return '/';
  return path;
}

/** One-line plain-text excerpt for the description tag (max ~200 characters). */
function excerpt(...parts: Array<string | null | undefined>): string | null {
  for (const part of parts) {
    const text = (part ?? '').replace(/\s+/g, ' ').trim();
    if (text) return text.length > 200 ? `${text.slice(0, 197).trimEnd()}…` : text;
  }
  return null;
}

function absoluteMedia(origin: string, file: string): string {
  let base = origin;
  try {
    base = new URL(origin).origin;
  } catch {
    // keep origin
  }
  return `${base}${mediaUrl(file)}`;
}

interface PageShare {
  title: string;
  description: string | null;
  imageUrl: string | null;
  typeKey?: string;
}

async function contentShare(base: string, id: string, lang: ShareLanguage, origin: string): Promise<PageShare | null> {
  switch (base) {
    case 'announcements': {
      const row = await prisma.announcement.findUnique({ where: { id } });
      if (!row) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(
          pickLanguage(lang, row.summaryEn, row.summaryDv),
          pickLanguage(lang, row.bodyEn, row.bodyDv)
        ),
        imageUrl: null,
        // Public notices use a different content type label in share previews.
        typeKey: row.type === 'notices' || row.type === 'procurement_tender' ? 'public-notices' : 'announcements',
      };
    }
    case 'publications': {
      const row = await prisma.publication.findUnique({ where: { id } });
      if (!row || row.status === 'draft') return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(
          pickLanguage(lang, row.summaryEn, row.summaryDv),
          pickLanguage(lang, row.bodyEn, row.bodyDv)
        ),
        imageUrl: null,
      };
    }
    case 'news': {
      const row = await prisma.newsArticle.findUnique({ where: { id } });
      if (!row || !row.isPublished) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(
          pickLanguage(lang, row.summaryEn, row.summaryDv),
          pickLanguage(lang, row.bodyEn, row.bodyDv)
        ),
        imageUrl: null,
      };
    }
    case 'events': {
      const row = await prisma.event.findUnique({ where: { id } });
      if (!row || !row.isPublished) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(pickLanguage(lang, row.descriptionEn, row.descriptionDv)),
        imageUrl: null,
      };
    }
    case 'sittings': {
      const row = await prisma.sitting.findUnique({ where: { id } });
      if (!row || !row.isPublic) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(
          pickLanguage(lang, row.descriptionEn, row.descriptionDv),
          pickLanguage(lang, row.minutesEn, row.minutesDv),
          row.venue,
          row.reference
        ),
        imageUrl: null,
      };
    }
    case 'resolutions': {
      const row = await prisma.resolution.findUnique({ where: { id } });
      if (!row || !row.isPublic) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(
          pickLanguage(lang, row.descriptionEn, row.descriptionDv),
          row.reference
        ),
        imageUrl: null,
      };
    }
    case 'services': {
      const row = await prisma.service.findUnique({ where: { id } });
      if (!row || !row.isPublished) return null;
      const title = pickLanguage(lang, row.nameEn, row.nameDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(pickLanguage(lang, row.descriptionEn, row.descriptionDv)),
        imageUrl: null,
      };
    }
    case 'galleries': {
      const row = await prisma.gallery.findUnique({
        where: { id },
        include: { items: { include: { mediaAsset: true }, orderBy: [{ sortOrder: 'asc' }] } },
      });
      if (!row || !row.isPublished) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      const image = row.items.find((item) => item.mediaAsset.kind === 'image');
      return {
        title,
        description: excerpt(pickLanguage(lang, row.descriptionEn, row.descriptionDv)),
        imageUrl: image ? absoluteMedia(origin, image.mediaAsset.file) : null,
      };
    }
    case 'reports': {
      const row = await prisma.report.findUnique({ where: { id } });
      if (!row || !row.isPublished) return null;
      const title = pickLanguage(lang, row.titleEn, row.titleDv);
      if (!title) return null;
      return {
        title,
        description: excerpt(pickLanguage(lang, row.summaryEn, row.summaryDv)),
        imageUrl: null,
      };
    }
    default:
      return null;
  }
}

/** Builds page-specific head meta for a public path using preloaded site settings. */
export async function buildHeadMetaForPath(
  row: SiteMetaRow | null,
  origin: string,
  rawPath: string
): Promise<HeadMeta | null> {
  const path = normalizePath(rawPath);
  const lang = shareLanguageOf(row);
  const base = buildHeadMeta(row, origin, path);
  if (path === '/') return base;

  const segments = path.split('/').filter(Boolean);
  if (segments.length === 1) {
    const baseKey = segments[0];
    if (SECTION_STRING_KEYS[baseKey]) {
      const label = sectionLabel(baseKey, lang);
      return buildHeadMeta(row, origin, path, { title: label });
    }
    return base;
  }

  if (segments.length === 2) {
    const [baseKey, id] = segments;
    if (!DETAIL_ID_PREFIX[baseKey] || !UUID_PATTERN.test(id)) return base;
    const share = await contentShare(baseKey, id, lang, origin);
    if (!share) return base;
    const label = sectionLabel(share.typeKey ?? baseKey, lang);
    const pageTitle = `${label} - ${share.title}`;
    return buildHeadMeta(row, origin, path, {
      title: pageTitle,
      description: share.description ?? undefined,
      imageUrl: share.imageUrl ?? undefined,
    });
  }

  return base;
}

/** Loads the site settings and builds the head meta for a public path. */
export async function getHeadMetaForPath(rawPath: string, origin: string): Promise<HeadMeta | null> {
  const row = await prisma.siteSetting.findUnique({ where: { id: 'site' } }).catch(() => null);
  return buildHeadMetaForPath(row, origin, rawPath);
}
