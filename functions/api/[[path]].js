// Cloudflare Pages Function: forwards /api/* requests to the Express API server.
//
// The API keeps running on the VPS (database, uploads and sessions live there).
// Set API_ORIGIN in the Pages project's environment variables, e.g.
//   API_ORIGIN = https://origin.nellaidhoo.gov.mv
// and add the Pages site's origin to TRUSTED_ORIGINS on the VPS.
export async function onRequest({ request, env }) {
  if (!env.API_ORIGIN) {
    return Response.json({ error: 'API_ORIGIN is not configured.' }, { status: 500 });
  }

  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, env.API_ORIGIN);

  const headers = new Headers(request.headers);
  headers.delete('host');

  const response = await fetch(target, {
    method: request.method,
    headers,
    redirect: 'manual',
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
  });

  // Pass status, headers (including Set-Cookie) and body straight through, so
  // the browser sees a same-origin response from the Pages site.
  return response;
}
