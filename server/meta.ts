// Builds the <title>, description and social-sharing tags (Open Graph / Twitter)
// that are injected into the built index.html when a page is served. Crawlers
// such as WhatsApp, Messenger, Facebook and X do not run the app's JavaScript,
// so these tags must be in the HTML they receive.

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
}

export interface HeadMeta {
  title: string | null;
  description: string | null;
  siteName: string | null;
  imageUrl: string | null;
  url: string;
  themeColor: string | null;
}

const RASTER_IMAGE = /\.(png|jpe?g|webp)$/i;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function clean(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function pick(en: string | null | undefined, dv: string | null | undefined): string {
  return clean(en) || clean(dv);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Returns null when there is nothing configured to inject (keep the template as-is). */
export function buildHeadMeta(row: SiteMetaRow | null, origin: string): HeadMeta | null {
  if (!row) return null;
  let base: string;
  try {
    base = new URL(origin).origin;
  } catch {
    return null;
  }

  const siteName = pick(row.siteNameEn, row.siteNameDv) || null;
  const description = pick(row.taglineEn, row.taglineDv) || pick(row.footerBlurbEn, row.footerBlurbDv) || null;

  // Only raster images work as link previews on the common social platforms.
  const shareName = clean(row.shareImageFile);
  const logoName = clean(row.logoFile);
  const imageFile = shareName || (RASTER_IMAGE.test(logoName) ? logoName : '');
  const imageUrl = imageFile ? `${base}/api/logos/${encodeURIComponent(imageFile)}` : null;

  const color = clean(row.primaryColor);
  const themeColor = HEX_COLOR.test(color) ? color : null;

  if (!siteName && !description && !imageUrl && !themeColor) return null;
  return { title: siteName, description, siteName, imageUrl, url: `${base}/`, themeColor };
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

  if (meta.title) {
    extra.push(metaTag('property', 'og:type', 'website'));
    if (meta.siteName) extra.push(metaTag('property', 'og:site_name', meta.siteName));
    extra.push(metaTag('property', 'og:title', meta.title));
    if (meta.description) extra.push(metaTag('property', 'og:description', meta.description));
    extra.push(metaTag('property', 'og:url', meta.url));
    if (meta.imageUrl) extra.push(metaTag('property', 'og:image', meta.imageUrl));

    extra.push(metaTag('name', 'twitter:card', meta.imageUrl ? 'summary_large_image' : 'summary'));
    extra.push(metaTag('name', 'twitter:title', meta.title));
    if (meta.description) extra.push(metaTag('name', 'twitter:description', meta.description));
    if (meta.imageUrl) extra.push(metaTag('name', 'twitter:image', meta.imageUrl));
  }

  if (meta.themeColor) extra.push(metaTag('name', 'theme-color', meta.themeColor));

  if (extra.length > 0) {
    const block = extra.join('\n    ');
    if (/<!--\s*site-meta\s*-->/i.test(out)) {
      out = out.replace(/<!--\s*site-meta\s*-->/i, () => block);
    } else {
      out = out.replace(/<\/head>/i, () => `  ${block}\n</head>`);
    }
  }

  return out;
}
