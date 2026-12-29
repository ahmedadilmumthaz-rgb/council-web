// Cloudflare Pages middleware: injects the site title, description and social
// share tags into index.html using the same rules as server/meta.ts. Only "/"
// and "/index.html" are rewritten; every other request passes straight through.
// The tags live in the HTML so link-preview crawlers (which do not run the app)
// see the current Site settings.

const RASTER_IMAGE = /\.(png|jpe?g|webp)$/i;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const clean = (value) => (typeof value === 'string' ? value.trim() : '');
const pick = (en, dv) => clean(en) || clean(dv);
const escapeHtml = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const metaTag = (attribute, key, content) => `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;

const faviconMime = (url) => {
  const ext = url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/png';
};

function buildHeadMeta(branding, origin) {
  if (!branding) return null;
  const siteName = pick(branding.siteName?.en, branding.siteName?.dv) || null;
  const description =
    pick(branding.tagline?.en, branding.tagline?.dv) || pick(branding.footerBlurb?.en, branding.footerBlurb?.dv) || null;

  const sharePath = clean(branding.shareImage?.url);
  const logoPath = clean(branding.logo?.url);
  const imagePath = sharePath || (RASTER_IMAGE.test(logoPath.split('?')[0]) ? logoPath : '');
  const imageUrl = imagePath ? new URL(imagePath, origin).toString() : null;

  // An uploaded logo is also the browser tab icon (favicon).
  const faviconUrl = logoPath ? new URL(logoPath, origin).toString() : null;
  const faviconType = faviconUrl ? faviconMime(logoPath) : null;

  const color = clean(branding.colorScheme?.primary);
  const themeColor = HEX_COLOR.test(color) ? color : null;

  if (!siteName && !description && !imageUrl && !themeColor && !faviconUrl) return null;
  return { title: siteName, description, siteName, imageUrl, url: `${origin}/`, themeColor, faviconUrl, faviconType };
}

function injectHeadMeta(html, meta) {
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

  const extra = [];
  if (meta.description) {
    const descriptionTag = metaTag('name', 'description', meta.description);
    const existing = /<meta\b[^>]*\bname\s*=\s*["']description["'][^>]*>/i;
    if (existing.test(out)) out = out.replace(existing, () => descriptionTag);
    else extra.push(descriptionTag);
  }

  if (meta.faviconUrl) {
    const faviconTag = `<link rel="icon" type="${meta.faviconType ?? 'image/png'}" href="${escapeHtml(meta.faviconUrl)}" />`;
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

    extra.push(metaTag('name', 'twitter:card', meta.imageUrl ? 'summary_large_image' : 'summary'));
    extra.push(metaTag('name', 'twitter:title', meta.title));
    if (meta.description) extra.push(metaTag('name', 'twitter:description', meta.description));
    if (meta.imageUrl) extra.push(metaTag('name', 'twitter:image', meta.imageUrl));
  }

  if (meta.themeColor) extra.push(metaTag('name', 'theme-color', meta.themeColor));

  if (extra.length > 0) {
    const block = extra.join('\n    ');
    if (/<!--\s*site-meta\s*-->/i.test(out)) out = out.replace(/<!--\s*site-meta\s*-->/i, () => block);
    else out = out.replace(/<\/head>/i, () => `  ${block}\n</head>`);
  }

  return out;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (
    (request.method !== 'GET' && request.method !== 'HEAD') ||
    (url.pathname !== '/' && url.pathname !== '/index.html')
  ) {
    return next();
  }

  const response = await next();
  if (!env.API_ORIGIN || !(response.headers.get('content-type') ?? '').includes('text/html')) return response;

  let branding = null;
  try {
    const settings = await fetch(new URL('/api/settings', env.API_ORIGIN), {
      headers: { accept: 'application/json' },
    });
    if (settings.ok) branding = (await settings.json()).branding ?? null;
  } catch {
    // API unreachable: fall back to the static HTML.
  }
  if (!branding) return response;

  const html = injectHeadMeta(await response.text(), buildHeadMeta(branding, url.origin));
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('cache-control', 'no-cache');
  return new Response(request.method === 'HEAD' ? null : html, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
