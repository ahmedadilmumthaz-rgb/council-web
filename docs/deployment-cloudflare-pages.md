# Deployment guide 2 — Cloudflare Pages

## Read this first

Cloudflare Pages is a **static site host plus serverless Functions**. It does not
run a long-lived Node/Express server, PostgreSQL, or local disk storage. This
app's API, database, uploads, login sessions and rate limits all live in the
Express server and PostgreSQL, so **the whole app cannot be deployed to
Cloudflare Pages alone.**

If you want Cloudflare Pages, use the **hybrid** described here:

- **Cloudflare Pages** serves the built frontend (`dist/`) from Cloudflare's
  CDN. Static asset requests are unlimited and free.
- A **Pages Function** (`functions/api/[[path]].js`, already in this repository)
  forwards `/api/*` requests to the Express API on a VPS.
- The **VPS** still runs the Express API, PostgreSQL and `uploads/`, deployed as
  in [Deployment guide 1](deployment-vps-cloudflare-origin.md).

```
Visitor ──HTTPS──▶ Pages (static files from dist/)
                 └─▶ Pages Function /api/* ──▶ Cloudflare ──▶ nginx on VPS ──▶ Express :3001 ──▶ PostgreSQL, uploads/
```

The browser only talks to the Pages site, so the API is same-origin for the
frontend: cookies, the admin session and the CSRF origin check keep working
without changing the frontend code.

> **Recommendation:** for a single council website, guide 1 (everything on the
> VPS behind Cloudflare) is simpler — one server to update, back up and monitor.
> Use this hybrid only if you specifically want the frontend on Pages' CDN.
> A full serverless rewrite (Workers + D1/Hyperdrive + R2) would be a separate
> project and is not covered here.

## What you need

- The VPS API running as in guide 1, with these differences:
  - The VPS is reachable through its own Cloudflare-proxied hostname,
    `origin.nellaidhoo.gov.mv` (DNS A record → `SERVER_IP`, proxied; Full
    (strict) TLS with the Origin Certificate covering `*.nellaidhoo.gov.mv`).
  - nginx `server_name` includes `origin.nellaidhoo.gov.mv` (already in the
    guide 1 configuration).
  - On the VPS `.env`, add the Pages site's origin(s) to `TRUSTED_ORIGINS` (see
    step 1 below).
- The project pushed to a Git provider (GitHub/GitLab) for the Pages Git
  integration, **or** the [Wrangler CLI](https://developers.cloudflare.com/pages/get-started/direct-upload/)
  for direct uploads.

Files already prepared in the repository:

| File | Purpose |
| --- | --- |
| `functions/api/[[path]].js` | Pages Function that proxies every `/api/*` request (method, headers, body, cookies) to `API_ORIGIN`. |
| `functions/_middleware.js` | Rewrites HTML page responses so the title, description, favicon and social-share tags match the requested page. For public paths it calls the API's `/api/share-meta` endpoint (content type + title + excerpt in the configured sharing language, Dhivehi by default). Static assets and `/api/*` pass through. |
| `public/_routes.json` | Copied into `dist/` by `vite build`; invokes Functions for page routes and `/api/*`, while excluding built static assets (`/assets/*`, favicon and common image files) so they stay free static traffic. |

---

## 1. Tell the VPS API to trust the Pages origin

When the browser on `https://nellaidhoo.gov.mv` (served by Pages) sends a login
or save request through the Function, the API on the VPS receives:

- `Origin: https://nellaidhoo.gov.mv` (the browser's origin, forwarded as-is), and
- `Host: origin.nellaidhoo.gov.mv` (the hostname the Function fetched).

The API's same-origin check compares these and would answer
`403 Request origin is not allowed`. Add the Pages origin (or origins, if you
test on a staging hostname such as `https://new.nellaidhoo.gov.mv`) to
`TRUSTED_ORIGINS` in `/srv/gazette/.env` on the VPS:

```dotenv
TRUSTED_ORIGINS="https://nellaidhoo.gov.mv,https://www.nellaidhoo.gov.mv"
```

Then restart the API:

```bash
sudo systemctl restart gazette
```

Notes:

- Values must be full origins (`https://host`), comma-separated, no trailing
  slash. Leave `TRUSTED_ORIGINS` unset for the normal guide 1 setup.
- Only origins listed here (or matching the request `Host`) may make admin
  writes. Cookies stay `SameSite=Lax` and `Secure`, and the Pages domain is the
  only site allowed by this list — do not add `*`, a `pages.dev` preview URL you
  do not control, or an unrelated domain.
- The API is reachable at `https://origin.nellaidhoo.gov.mv/api/...`; it also
  still serves the built site there, which is harmless. You can restrict nginx
  on the origin hostname to `/api/` only if you prefer.

---

## 2. Create the Pages project (Git integration)

1. Push this repository to GitHub or GitLab (private repository is fine).
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**,
   pick the repository.
3. Project name: e.g. `nellaidhoo-council` (this becomes
   `nellaidhoo-council.pages.dev`).
4. Build settings:

   | Setting | Value |
   | --- | --- |
   | Framework preset | None (or Vite) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | `/` (leave empty) |

5. **Environment variables** (Production):

   | Variable | Value | Purpose |
   | --- | --- | --- |
   | `NODE_VERSION` | `24` | Matches the Node version the app is developed on. |
   | `API_ORIGIN` | `https://origin.nellaidhoo.gov.mv` | Where the Function sends `/api/*`. Use the VPS origin hostname, **not** the Pages domain (that would loop back to Pages). |

   Do not add database passwords or any other server secrets here. The build
   needs none (the app reads no `VITE_*` variables), and `.env` is not uploaded.

6. **Save and Deploy.** The build log should show `vite build` completing and
   the Functions bundling `functions/api/[[path]].js`.
7. Open `https://<project>.pages.dev` to check the static site loads. Public
   read requests work already; admin sign-in and saves are rejected on this
   `pages.dev` hostname as an untrusted origin — expected, until you use the
   custom domain (next step). Do not add `*.pages.dev` to `TRUSTED_ORIGINS`.

### Direct upload alternative (no Git)

If the repository is not on GitHub/GitLab, you can upload from your computer.
Run from the project root (Wrangler reads `functions/` from the current
directory and uploads `dist/`):

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name nellaidhoo-council
```

The first run creates the project; set `API_ORIGIN` and `NODE_VERSION` under the
project's **Settings → Environment variables** in the dashboard and deploy
again. `NODE_VERSION` is only needed for Git builds.

---

## 3. Attach the custom domain

In the Pages project → **Custom domains** → **Set up a custom domain**, add
`nellaidhoo.gov.mv` and `www.nellaidhoo.gov.mv`. Because the domain's DNS is in
the same Cloudflare account, Pages creates the required DNS records itself.

**Cutover order matters**, because a hostname can point either at the old site,
the VPS, or Pages — not several at once:

1. While testing, attach a temporary hostname instead, e.g.
   `new.nellaidhoo.gov.mv`, and add `https://new.nellaidhoo.gov.mv` to
   `TRUSTED_ORIGINS` on the VPS. Visit `https://new.nellaidhoo.gov.mv` and test
   the site and `/#/admin` login.
2. Import old-site content beforehand as described in guide 1 (the import only
   needs the API, which the Function proxies).
3. At cutover, add the apex and `www` domains to the Pages project. Cloudflare
   replaces the existing A/CNAME records with the Pages ones. Wait for the
   custom domain status to become **Active**.

---

## 4. Verify

From your computer:

```bash
# Static frontend served by Pages
curl -sSI https://nellaidhoo.gov.mv/ | head -n 5

# API through the Pages Function
curl -sS https://nellaidhoo.gov.mv/api/health
# {"ok":true}

curl -sS https://nellaidhoo.gov.mv/api/publications | head -c 120
```

In the browser:

1. Open `https://nellaidhoo.gov.mv/#/admin` and sign in. The session cookie is
   set for `nellaidhoo.gov.mv` (passed through the Function).
2. Save a change (POST/PUT) — this proves `TRUSTED_ORIGINS` is set correctly.
3. Upload a logo, a small media file and a larger (e.g. 10 MB) attachment —
   this proves streaming uploads through the Function.
4. Open a private draft's attachment URL while signed out and confirm `404`.

In the Cloudflare dashboard → Pages project → **Functions → Invocation routes**,
confirm the generated rules include `/*` and exclude static files such as
`/assets/*` and `/favicon.svg` (from `dist/_routes.json`), so those assets never
invoke a Function. Also check the page source (View Source, not Inspect) contains
the expected `<title>` and `og:title` / `og:description` / `og:image` tags — for
example `/announcements/<id>` should show `<title>Announcements - …</title>` (or
the Dhivehi equivalent when the sharing language is Dhivehi).

---

## 4a. Backups when using Pages

**Admin → Backup & restore** is served by the VPS API, so it works with the
Cloudflare Pages frontend too. Cloudflare limits request bodies to 100 MB on
Free/Pro plans, so a backup archive larger than that must be restored through
the VPS origin hostname (or directly on the server), not through the Pages
domain.

## 5. How it behaves, limits and costs

- **Pages Functions on the free plan** share Workers limits: **100,000
  invocations per day** and 10 ms CPU time per invocation (2026 figures; check
  Cloudflare's limits page before launch). Our Function only proxies — network
  wait time does not count as CPU. Every API call goes through the Function,
  including the several calls each page load makes (settings, heroes, page
  copy, publications, …), so budget roughly a few thousand to ~10,000 page views
  per day. Static assets are unlimited. Upgrading to Workers Paid removes the
  daily cap.
- **Request/upload size:** the Cloudflare free plan allows request bodies up to
  100 MB; the API itself accepts up to 25 MB (media). Uploads stream through the
  Function without buffering the whole file.
- **Visitor IPs and rate limiting:** the Function calls `origin.nellaidhoo.gov.mv`
  inside the same Cloudflare zone, so `CF-Connecting-IP` reaches the VPS as the
  real visitor IP, and the `real_ip` / `X-Forwarded-For` nginx setup from guide 1
  keeps the login and form rate limits per visitor. (Preview deployments on
  `*.pages.dev` are cross-zone; there Cloudflare reports a shared Worker IP
  `2a06:98c0:3600::103` instead, so rate limits are shared across all preview
  visitors — test only.)
- **Latency:** every API call takes one extra hop (Function → Cloudflare → VPS).
  Fine for this site, but page data loads are slightly slower than guide 1.
- **File-size limit for static assets:** Pages serves static files up to 25 MiB
  and max 20,000 files — the Vite build is far below that. Uploaded media,
  fonts, logos and attachments are served by the VPS API through the Function,
  not as Pages static assets.
- **Two things to deploy:** content and code changes to the API go to the VPS
  (guide 1, section 10); frontend changes go to Pages on every push to the
  production branch. The frontend has no build-time API URL — it always calls
  relative `/api/*` — so the two can be deployed independently.

---

## 6. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `404` on `/api/health` | The Function is not deployed. Check the Pages build output for the Functions bundle, that `functions/api/[[path]].js` is in the repository, and that `dist/_routes.json` exists (built from `public/_routes.json`). On direct upload, run Wrangler from the project root. |
| `500 {"error":"API_ORIGIN is not configured."}` | `API_ORIGIN` is missing for the Production environment in the Pages project. Add it and redeploy (env changes need a new deployment). |
| `403 {"error":"Request origin is not allowed"}` when saving or signing in | The Pages origin is not in `TRUSTED_ORIGINS` on the VPS, or the API was not restarted after editing `.env`. Use `https://` and the exact host you opened (apex vs `www` are different origins). |
| `502` from the API through Pages | The Function reached Cloudflare but the VPS origin failed. Test `https://origin.nellaidhoo.gov.mv/api/health` directly and check `journalctl -u gazette` on the VPS. |
| `524` / timeout | VPS down, firewall not allowing Cloudflare IPs, or database hanging (health should return 503 quickly). |
| Sign-in appears to succeed but the next request is unauthenticated | Confirm `Set-Cookie` passes through: API must run with `NODE_ENV=production` behind HTTPS (cookie `Secure`), and you must use the HTTPS Pages custom domain. Clear old cookies for the domain and try again. |
| `413` on upload | Above the 25 MB app limit, the nginx `client_max_body_size 26m` limit, or Cloudflare's 100 MB request body limit. |
| `Error 1027` | Daily 100,000 Pages Functions invocation limit reached on the free plan. Upgrade to Workers Paid or move to guide 1. |
| Changes to the Function don't take effect | Functions only deploy with a new Pages deployment (push, or run `wrangler pages deploy dist` again). |

---

## 7. Going back to guide 1

The VPS already serves the built site on `origin.nellaidhoo.gov.mv` (and will on
any hostname in its `server_name`). To drop Pages:

1. Change the `nellaidhoo.gov.mv` and `www` DNS records from the Pages records
   back to an A record → `SERVER_IP` (proxied).
2. Remove (or leave) `TRUSTED_ORIGINS` on the VPS — with the browser talking to
   the VPS directly, `Origin` and `Host` match and the allowlist is not needed.
3. Delete the Pages project if no longer used.
