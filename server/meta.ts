// Builds the <title>, description and social-sharing tags (Open Graph / Twitter)
// that are injected into the built index.html when a page is served. Crawlers
// such as WhatsApp, Messenger, Facebook and X do not run the app's JavaScript,
// so these tags must be in the HTML they receive.

export type ShareLanguage = 'dv' | 'en';

export interface SiteMetaRow {
  siteNameEn?: string | null;
  siteNameDv?: string | null;
  taglineEn?: string | null;
  taglineDv?: string | null;
  footerBlurbEn?: string | null;
  footerBlurbDv?: string | null;
  logoFile?: string | null;
  shareImageFile?: string | null;
  primaryColor?: string | null;
  shareLanguage?: string | null;
}

export interface HeadMetaPage {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
}

export interface HeadMeta {
  title: string | null;
  description: string | null;
  siteName: string | null;
  imageUrl: string | null;
  url: string;
  themeColor: string | null;
  faviconHref: string | null;
  faviconType: string | null;
  locale: string | null;
}

const RASTER_IMAGE = /\.(png|jpe?g|webp)$/i;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Dhivehi is the default language for link previews; admins can switch to English. */
export function shareLanguageOf(row: SiteMetaRow | null | undefined): ShareLanguage {
  return row?.shareLanguage === 'en' ? 'en' : 'dv';
}

function clean(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Picks the requested language first and falls back to the other language if empty. */
export function pickLanguage(lang: ShareLanguage, en: string | null | undefined, dv: string | null | undefined): string {
  return lang === 'dv' ? clean(dv) || clean(en) : clean(en) || clean(dv);
}

/** MIME type for a favicon, chosen from the stored file extension. */
export function faviconMime(fileName: string): string {
  const ext = fileName.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/png';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the head metadata for a page. `page` overrides the title/description/
 * image for content pages (e.g. "Announcements - <title>"); without it the
 * site-level sharing defaults are used. Returns null when there is nothing
 * configured to inject (keep the template as-is).
 */
export function buildHeadMeta(
  row: SiteMetaRow | null,
  origin: string,
  path = '/',
  page: HeadMetaPage | null = null
): HeadMeta | null {
  let base: string;
  try {
    base = new URL(origin).origin;
  } catch {
    return null;
  }

  const lang = shareLanguageOf(row);
  const siteName = row ? pickLanguage(lang, row.siteNameEn, row.siteNameDv) || null : null;
  const defaultDescription = row
    ? pickLanguage(lang, row.taglineEn, row.taglineDv) || pickLanguage(lang, row.footerBlurbEn, row.footerBlurbDv) || null
    : null;

  // Only raster images work as link previews on the common social platforms.
  const shareName = clean(row?.shareImageFile);
  const logoName = clean(row?.logoFile);
  const imageFile = shareName || (RASTER_IMAGE.test(logoName) ? logoName : '');
  const defaultImageUrl = imageFile ? `${base}/api/logos/${encodeURIComponent(imageFile)}` : null;

  const color = clean(row?.primaryColor);
  const themeColor = HEX_COLOR.test(color) ? color : null;
  const faviconHref = logoName ? `${base}/api/logos/${encodeURIComponent(logoName)}` : null;
  const faviconType = logoName ? faviconMime(logoName) : null;
  const locale = lang === 'dv' ? 'dv_MV' : 'en_US';

  const title = (page ? page.title : siteName) || null;
  const description = (page?.description !== undefined ? clean(page.description) : defaultDescription) || null;
  const imageUrl = clean(page?.imageUrl) || defaultImageUrl;
  const cleanPath = path.startsWith('/') ? path.split('?')[0] || '/' : `/${path}`;
  const url = `${base}${cleanPath === '/' ? '/' : cleanPath}`;

  if (!title && !description && !imageUrl && !themeColor && !faviconHref) return null;
  return { title, description, siteName, imageUrl, url, themeColor, faviconHref, faviconType, locale };
}

function metaTag(attribute: 'name' | 'property', key: string, content: string): string {
  return `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;
}

/** Injects the meta tags into an HTML document (idempotent for the same meta). */
export function injectHeadMeta(html: string, meta: HeadMeta | null): string {
  if (!meta) return html;
  let out = html;

  if (meta.title) {
    const titleTag = `<title>${escapeHtml(meta.title)}</title>`;
    if (/<title[^>]*>[\s\S]*?<\/title>/i.test(out)) {
      out = out.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => titleTag);
    } else {
      out = out.replace(/<\/head>/i, () => `  ${titleTag}\n</head>`);
    }
  }

  const extra: string[] = [];

  if (meta.description) {
    const descriptionTag = metaTag('name', 'description', meta.description);
    const existing = /<meta\b[^>]*\bname\s*=\s*["']description["'][^>]*>/i;
    if (existing.test(out)) out = out.replace(existing, () => descriptionTag);
    else extra.push(descriptionTag);
  }

  if (meta.faviconHref) {
    const faviconTag = `<link rel="icon" type="${meta.faviconType ?? 'image/png'}" href="${escapeHtml(meta.faviconHref)}" />`;
    const existingIcon = /<link\b[^>]*\brel\s*=\s*["'](?:shortcut )?icon["'][^>]*>/i;
    if (existingIcon.test(out)) out = out.replace(existingIcon, () => faviconTag);
    else extra.push(faviconTag);
  }

  if (meta.title) {
    extra.push(metaTag('property', 'og:type', 'website'));
    if (meta.siteName) extra.push(metaTag('property', 'og:site_name', meta.siteName));
    extra.push(metaTag('property', 'og:title', meta.title));
    if (meta.description) extra.push(metaTag('property', 'og:description', meta.description));
    extra.push(metaTag('property', 'og:url', meta.url));
    if (meta.imageUrl) extra.push(metaTag('property', 'og:image', meta.imageUrl));
    if (meta.locale) extra.push(metaTag('property', 'og:locale', meta.locale));

    extra.push(metaTag('name', 'twitter:card', meta.imageUrl ? 'summary_large_image' : 'summary'));
    extra.push(metaTag('name', 'twitter:title', meta.title));
    if (meta.description) extra.push(metaTag('name', 'twitter:description', meta.description));
    if (meta.imageUrl) extra.push(metaTag('name', 'twitter:image', meta.imageUrl));
  }

  if (meta.themeColor) extra.push(metaTag('name', 'theme-color', meta.themeColor));

  if (extra.length > 0) {
    const block = extra.join('\n    ');
    if (/<!--\s*site-meta\s*-->/i.test(html) || /<!--\s*site-meta\s*-->/i.test(out)) {
      out = out.replace(/<!--\s*site-meta\s*-->/i, () => block);
    } else {
      out = out.replace(/<\/head>/i, () => `  ${block}\n</head>`);
    }
  }

  return out;
}
