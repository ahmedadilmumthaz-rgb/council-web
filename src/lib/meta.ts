// Keeps the browser tab title and social-sharing tags in the page in sync with
// the saved site settings and the current public page. The server already
// injects the same tags into the HTML for crawlers; this covers single-page
// navigation and immediate updates after an admin saves new settings.

import type { ShareMeta, SiteBranding } from './types';

const RASTER_IMAGE = /\.(png|jpe?g|webp)$/i;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function faviconType(url: string): string {
  const ext = url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/png';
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

/** Points the browser tab icon at the uploaded logo or a supplied favicon URL. */
function setFavicon(href: string | null | undefined, type?: string | null): void {
  const links = document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]');
  let link = links[0];
  for (let index = 1; index < links.length; index += 1) links[index].remove();
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  const target = href?.trim() || '/favicon.svg';
  link.rel = 'icon';
  link.href = target;
  link.type = type || (href?.trim() ? faviconType(target) : 'image/svg+xml');
}

function sharePick(lang: 'dv' | 'en', en: string | null | undefined, dv: string | null | undefined): string {
  const clean = (value: string | null | undefined) => (value ?? '').trim();
  return lang === 'dv' ? clean(dv) || clean(en) : clean(en) || clean(dv);
}

/** Applies site-wide branding metadata. Per-page metadata from the server overrides this. */
export function applyDocumentMeta(branding: SiteBranding): void {
  if (typeof document === 'undefined') return;

  const lang = branding.shareLanguage === 'en' ? 'en' : 'dv';
  const siteName = sharePick(lang, branding.siteName.en, branding.siteName.dv);
  const description =
    sharePick(lang, branding.tagline.en, branding.tagline.dv) ||
    sharePick(lang, branding.footerBlurb.en, branding.footerBlurb.dv);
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

  setMeta('property', 'og:locale', lang === 'dv' ? 'dv_MV' : 'en_US');
  setMeta('name', 'twitter:card', siteName || description ? (imageUrl ? 'summary_large_image' : 'summary') : null);
  setMeta('property', 'og:image', imageUrl);
  setMeta('name', 'twitter:image', imageUrl);
  setMeta('name', 'theme-color', themeColor);
}

/** Applies the server-computed metadata for the current public page (title, description, image, URL). */
export function applyShareMeta(meta: ShareMeta): void {
  if (typeof document === 'undefined') return;

  if (meta.title) document.title = meta.title;
  if (meta.description) setMeta('name', 'description', meta.description);

  if (meta.title) {
    setMeta('property', 'og:title', meta.title);
    setMeta('name', 'twitter:title', meta.title);
    setMeta('property', 'og:type', 'website');
  }
  if (meta.siteName) setMeta('property', 'og:site_name', meta.siteName);
  if (meta.description) {
    setMeta('property', 'og:description', meta.description);
    setMeta('name', 'twitter:description', meta.description);
  }
  if (meta.url) setMeta('property', 'og:url', meta.url);
  if (meta.imageUrl) {
    setMeta('property', 'og:image', meta.imageUrl);
    setMeta('name', 'twitter:image', meta.imageUrl);
  } else {
    setMeta('property', 'og:image', null);
    setMeta('name', 'twitter:image', null);
  }
  if (meta.title || meta.description) {
    setMeta('name', 'twitter:card', meta.imageUrl ? 'summary_large_image' : 'summary');
  }
  if (meta.locale) setMeta('property', 'og:locale', meta.locale);
  if (meta.themeColor) setMeta('name', 'theme-color', meta.themeColor);
  if (meta.faviconHref) setFavicon(meta.faviconHref, meta.faviconType);
}
