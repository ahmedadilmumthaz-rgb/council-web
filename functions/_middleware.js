// Cloudflare Pages middleware: rewrites HTML responses so the <title>,
// description, favicon and social-share tags match the current page. The
// metadata is built by the API (/api/share-meta) using the same rules as the
// Express server, including per-content previews in the configured share
// language. Static assets and /api/* requests pass straight through.

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const metaTag = (attribute, key, content) => `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;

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
    if (/<!--\s*site-meta\s*-->/i.test(out)) out = out.replace(/<!--\s*site-meta\s*-->/i, () => block);
    else out = out.replace(/<\/head>/i, () => `  ${block}\n</head>`);
  }

  return out;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if ((request.method !== 'GET' && request.method !== 'HEAD') || url.pathname.startsWith('/api/')) {
    return next();
  }

  let response = await next();
  let type = response.headers.get('content-type') ?? '';

  // SPA deep links such as /announcements/<id>: make sure we get index.html
  // even when the static handler does not apply the SPA fallback itself.
  if ((response.status !== 200 || !type.includes('text/html')) && env.ASSETS) {
    try {
      const indexResponse = await env.ASSETS.fetch(
        new Request(new URL('/index.html', url).toString(), { method: request.method })
      );
      if (indexResponse.status === 200 && (indexResponse.headers.get('content-type') ?? '').includes('text/html')) {
        response = indexResponse;
        type = indexResponse.headers.get('content-type') ?? '';
      }
    } catch {
      // Keep the original response.
    }
  }

  if (!env.API_ORIGIN || response.status !== 200 || !type.includes('text/html')) return response;

  let meta = null;
  try {
    const metaResponse = await fetch(
      new URL(`/api/share-meta?path=${encodeURIComponent(url.pathname)}`, env.API_ORIGIN),
      { headers: { accept: 'application/json' } }
    );
    if (metaResponse.ok) meta = await metaResponse.json();
  } catch {
    // API unreachable: fall back to the static HTML.
  }
  if (!meta) return response;

  // The API built absolute links against API_ORIGIN; point them at the public Pages origin.
  const apiOrigin = new URL(env.API_ORIGIN).origin;
  const publicOrigin = url.origin;
  const rewrite = (value) => (typeof value === 'string' ? value.split(apiOrigin).join(publicOrigin) : value);
  meta.url = rewrite(meta.url);
  meta.imageUrl = rewrite(meta.imageUrl);
  meta.faviconHref = rewrite(meta.faviconHref);

  const html = injectHeadMeta(await response.text(), meta);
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
