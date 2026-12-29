// Keeps the browser tab title and social-sharing tags in the page in sync with
// the saved site settings (the server already injects them into the HTML for
// crawlers; this covers single-page navigation and immediate updates after an
// admin saves new settings).

import type { SiteBranding } from './types';

const RASTER_IMAGE = /\.(png|jpe?g|webp)$/i;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function pick(en: string, dv: string): string {
  return (en || '').trim() || (dv || '').trim();
}

function faviconType(url: string): string {
  const ext = url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/png';
}

/** Points the browser tab icon at the uploaded logo, or back to the bundled favicon. */
function setFavicon(logoUrl: string | null | undefined): void {
  const links = document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]');
  let link = links[0];
  for (let index = 1; index < links.length; index += 1) links[index].remove();
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  const href = logoUrl?.trim() ? logoUrl.trim() : '/favicon.svg';
  link.rel = 'icon';
  link.href = href;
  link.type = logoUrl?.trim() ? faviconType(href) : 'image/svg+xml';
}

function setMeta(attribute: 'name' | 'property', key: string, content: string | null): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!content) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function applyDocumentMeta(branding: SiteBranding): void {
  if (typeof document === 'undefined') return;

  const siteName = pick(branding.siteName.en, branding.siteName.dv);
  const description = pick(branding.tagline.en, branding.tagline.dv) || pick(branding.footerBlurb.en, branding.footerBlurb.dv);
  const origin = window.location.origin;

  const imagePath = branding.shareImage?.url || (branding.logo && RASTER_IMAGE.test(branding.logo.url) ? branding.logo.url : '');
  const imageUrl = imagePath ? new URL(imagePath, origin).toString() : null;
  const rawColor = (branding.colorScheme?.primary ?? '').trim();
  const themeColor = HEX_COLOR.test(rawColor) ? rawColor : null;

  if (siteName) document.title = siteName;
  setFavicon(branding.logo?.url);

  if (description) {
    setMeta('name', 'description', description);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:description', description);
  }

  if (siteName) {
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', siteName);
    setMeta('property', 'og:title', siteName);
    setMeta('property', 'og:url', `${origin}/`);
    setMeta('name', 'twitter:title', siteName);
  }

  setMeta('name', 'twitter:card', siteName || description ? (imageUrl ? 'summary_large_image' : 'summary') : null);
  setMeta('property', 'og:image', imageUrl);
  setMeta('name', 'twitter:image', imageUrl);
  setMeta('name', 'theme-color', themeColor);
}
