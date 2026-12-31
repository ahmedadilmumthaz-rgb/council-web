# Republic Gazette

A bilingual (English / Dhivehi) government publication site with an in-app CMS.

- **Public site** — an island/Council introduction with island statistics, featured announcements, public notices, news, laws and regulations, public-works progress, services and more.
- **CMS** — `/#/admin`, protected by username/password accounts with roles and permissions. Publish publications, announcements, and projects in both languages, manage project milestones, edit Home/About page copy, edit site branding/header/footer (name, logo, contact details), add extra navigation links, manage users, review the audit log, and upload the site's Dhivehi typeface. Site settings also drive the browser tab title, theme color and social link previews (site share image and the default link-sharing language: Dhivehi by default, switchable to English under Site settings). Public pages use clean shareable URLs (e.g. `/announcements/<id>`, `/reports/<id>`); shared content previews show the content type and title (for example “Announcements - …” or “Reports - …”) with an excerpt in the selected sharing language; old `#/…` links still work and are converted automatically. Editors can translate Dhivehi and English inputs with a hover icon; only a Super Administrator can configure the translation provider (Google AI Studio Gemini — default, using the Interactions API — Google Cloud Translation, OpenAI, Anthropic or OpenRouter) and its own API key under the Translation tab.
- **Stack** — React 18 + Vite + Tailwind CSS, Express 5 API, PostgreSQL via Prisma 7.

## Requirements

- Node.js 20+
- PostgreSQL 15+ (bare metal; Docker is not used)

## Install

```bash
npm ci
cp .env.example .env
```

Edit `.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string, e.g. `postgresql://gazette:secret@127.0.0.1:5432/gazette?schema=public` |
| `ADMIN_PASSWORD` | Password for the bootstrap `admin` user (Super Administrator), created on first start. Use a long, unique value. |
| `SESSION_SECRET` | Random string used to sign session cookies. |
| `PORT` | API/HTTP port (default `3001`). |
| `HOST` | Address to listen on (default `127.0.0.1`). Change only if the reverse proxy runs on another machine. |
| `NODE_ENV` | `production` on the server (enables Secure cookies and serves `dist/`). |
| `TRUSTED_ORIGINS` | Optional comma-separated origins allowed to make admin writes when the frontend is served from another hostname (Cloudflare Pages hybrid, see `docs/deployment-cloudflare-pages.md`). Leave unset for the single-server setup. |
| `APP_URL` | Optional public site URL used in staff password-reset emails, e.g. `https://nellaidhoo.gov.mv`. Falls back to the first `TRUSTED_ORIGINS` entry or the request host. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | SMTP server for staff password-reset emails. `SMTP_SECURE` defaults to `true` on port 465, otherwise `false`. |
| `MAIL_FROM` | Sender address for password-reset emails, e.g. `Nellaidhoo Council CMS <no-reply@nellaidhoo.gov.mv>`. |
| `PASSWORD_RESET_TTL_MINUTES` | Optional lifetime of reset links in minutes (default `30`, allowed range 5–240). |
| `MAIL_OUTBOX_DIR` | Local/test only: write outgoing emails as JSON files to this folder instead of sending via SMTP. Leave unset in production. |

Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the database and role (adjust names to match `DATABASE_URL`):

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE gazette LOGIN PASSWORD 'secret';
CREATE DATABASE gazette OWNER gazette;
SQL
```

## Database setup

```bash
npx prisma generate          # generates the client into server/generated
npx prisma migrate deploy    # applies prisma/migrations
npx prisma db seed           # loads the sample publications/projects
```

`npm ci` runs `prisma generate` automatically (postinstall). For local schema
changes use `npm run db:migrate` (Prisma migrate dev) instead of `migrate deploy`.

## Admin CMS

- Open `/#/admin` and sign in with username `admin` and `ADMIN_PASSWORD` (the server creates this Super Administrator account on first start).
- Manage publications, projects, and milestones (create/edit/delete).
- Edit Home/About page copy in English and Dhivehi (blank values fall back to built-in text).
- About page: structured institutional profile for Nellaidhoo Council with sections for **About the Council, Nellaidhoo – Our Island, Vision & Mission & Core Values, Responsibilities, Meet Your Council, Council Secretariat, Governance & Accountability and Related Links**. Council members and committees are pulled live from **People / Committees**, the Secretariat and departments from the published **Organisation structure**, office contact details from **Site settings**, and island highlights from **Island statistics**. The About page CMS editor supports bilingual content for every section, repeatable value/responsibility cards, section-specific image upload, reorder/enable/disable sections, related-link destination selection and a live preview with unsaved edits. Migration `20261231180000_about_page_redesign` removes obsolete About copy overrides so the redesigned content appears.
- Edit site settings: site name, tagline, office name, address, email, contact number, optional hotline (shown larger in the footer), hours, footer text (bilingual), and logo.
- Logo upload: PNG/JPG/WEBP/SVG, up to 2 MB. Raster logos are automatically optimised for the web with `sharp` (auto-oriented, capped at 1024 px, small logos lifted to at least 512 px and compressed for clear favicon/header/share-preview display); SVGs are kept vector. Stored in `uploads/logos/` and served at `/api/logos/<file>`. Remove restores the default emblem. Share-preview fallback renders the logo with `object-contain` rather than cropping it.
- Navigation: add/edit/remove/reorder/hide extra nav links. Use internal links like `#/publications` or full `https://` URLs for external sites.
- Brand kit fonts: upload WOFF2/WOFF/TTF/OTF (up to 5 MB) per text role — title, subtitle, heading, body, and Dhivehi — in the CMS; stored in `uploads/fonts/`. Each role also has adjustable size (70–160%) and line spacing (0.8–2.5).
- Attachments: add PDF/image/TXT/CSV/Office documents (up to 10 MB each) to publications; files are stored in `uploads/attachments/` and appear as downloads on the public detail page.
- Session is an 8-hour signed httpOnly cookie (`SameSite=Lax`); every admin route requires an authenticated session plus a role permission (enforced server-side), mutating routes also require a same-origin check, and login is rate-limited (10 tries / 15 min / IP).
- Staff password reset: the sign-in screen has a **Forgot password?** link. Staff enter the email saved on their user account under **Users**; the server emails a single-use reset link (default 30 minutes). Reset tokens are stored only as SHA-256 hashes, are invalidated when a new link is requested, and resetting a password signs out existing sessions. Requests and successful resets are audit-logged and rate-limited, and responses do not reveal whether an email address has an account. Configure SMTP with the `SMTP_*` / `MAIL_FROM` / `APP_URL` variables; local development and tests can use `MAIL_OUTBOX_DIR`.
- Users & roles: manage admin accounts from the **Users** tab — `Super Administrator` (full access), `Content Editor` (content/settings, no user or audit access), and `Viewer` (read-only). Every admin action is recorded in the append-only **Audit log** tab.
- People & governance: manage **People** (the unified directory), their **Appointments** (Council / WDC / Staff positions, linked to terms), **Terms**, and **Committees** (with members) — the single source of truth for the Council, WDC and staff. People can have a photo. Terms carry a body-specific term number (e.g. Council Term 5, WDC Term 3) and share a common period (start/end date) across bodies; editing the period dates updates every body in that period. Appointments can only select a term of their own body. Committee members can be existing People records or **external members from other government institutions/partner organisations** (bilingual name, position and organisation stored on the committee membership without adding them to Council staff); the public committees page shows their designation and institution with an External badge.
- Organisation structure: position-group based organisation module under **Organisation chart** — units (root, governance/committee branches, sections and sub-units), position groups with approved quantities, individual post slots (each with reference, grade, employment type, effective dates and independent assignment/vacancy status), reporting relationships, tree/list directory views, working preview, draft versions and approval/publication by reviewers. Vacancies and establishment totals (approved, occupied, vacant, vacancy rate, by unit/grade/employment type) are calculated automatically from slots and current assignments. The public page `/#/structure` shows only the latest published version with collapsible branches, group quantities, expandable post cards (photos/names for holders, clear VACANT labels), colour-coded hierarchy, directory view, RTL support and last-updated date. See `ORGANISATION_MODULE_V3.md`, `ORGANISATION_MODULE_ARCHITECTURE.md`, `ORGANISATION_MODULE_IMPLEMENTATION.md` and `ORGANISATION_MODULE_TESTING.md`.
- Organisation module data: migration `20261231120000_organisation_position_groups` preserves all existing organisation records by turning each existing position into a one-slot position group (same ids, assignments and history kept). Existing sites that imported the legacy chart can run `npm run db:migrate-organisation` once; the endorsed Nellaidhoo Council structure is loaded separately with `npm run db:configure-organisation` (dry run) then `npm run db:configure-organisation -- --apply`: it deactivates (never deletes) existing active organisation records and creates the official 8 units / 21 groups / 47 slots (45 approved establishment posts + 2 leadership roles outside the count), which an administrator then reviews and publishes through the normal draft → review → publish workflow.
- Sittings: manage Council and WDC **Sittings** — official reference, agenda items, attendance, minutes and attached files — and publish them to the public sittings page (`/#/sittings`).
- Resolutions: manage **Resolutions** (decisions tracked independently from the sitting that produced them, with implementation updates) and publish them to the public resolutions page (`/#/resolutions`).
- News: manage **News** articles (bilingual, categorised, featured, publish/draft) shown on the public news page (`/#/news`).
- Social links: manage **Social links** (Facebook, YouTube, Instagram, X, TikTok, LinkedIn, Viber, WhatsApp) shown as icons in the site footer.
- Documents: manage the central **Document repository** — categorised documents with visibility levels (`public` / `restricted` / `internal`) and file uploads; public documents appear as downloads on the public documents page (`/#/documents`).
- Menu builder: the site navigation is fully configurable — reorder, hide, group into dropdowns, and add custom links from the **Navigation** tab (previously the nav was hard-coded).
- Media library: upload and manage **Media** (images/videos) with metadata (title, alt text, caption, credit), served at `/api/media/<file>`.
- Reports: manage **Reports** (six-monthly, annual, development-plan, WDC, LGA, project-progress, other) with a reporting period, publish flag and file upload, shown on the public transparency page (`/#/reports`).
- Project progress: record **project progress as dated updates** (with notes) instead of overwriting a percentage — the history is preserved and the project's current progress is synced from the latest update. Projects can have an optional **cover image** (uploaded or chosen from the media library) shown on the public project cards and home page, and each **milestone can have multiple images** shown beneath that milestone on the public project card. Images are stored in the shared media library; project covers and milestone images are delivered by migration `20261231190000_project_cover_milestone_images`.
- Events: manage **Events** (community/cultural/sports/official/workshop) with date, time and location, shown on the public events page (`/#/events`).
- Galleries: manage **Galleries** of photos and videos (bulk upload or pick from the media library, captions, alt text, ordering), optionally linked to an event, shown on the public gallery page (`/#/galleries`) and the event page.
- Approval workflow: sittings (with minutes), resolutions, news, events, services, galleries and reports go Draft → Submitted → Changes requested or Published. **Content Authors** draft and submit, **Content Reviewers** and Super Administrators approve from the **Review** tab. **Council Secretariat** prepares sittings and resolutions, approved by a **Council Approver** or a **WDC Approver** according to the body (a resolution follows its linked sitting). Each item keeps a history, including the previous version whenever published content changes. Other modules publish directly.
- CMS dashboard & navigation: a grouped left sidebar on desktop and a collapsible drawer on mobile (Dashboard; Content; Council & Governance; Public Information; Website; Administration). The landing dashboard shows live counts, quick actions, recent audit activity (for users with audit permission) and calculated English/Dhivehi translation coverage.
- Site settings: organised into Identity, Appearance, Header, Contact, Footer and SEO & Sharing tabs with a live preview, preset colour palettes, link-sharing preview cards and favicon status.
- Page headers: customise each page's hero (image or video, height, colours, overlay, focal point, title and description) with a live preview. Untouched pages keep the built-in design.
- Home island statistics: stat cards below the Home hero (Total population, Male / female population, Registered / operating businesses, Foreign residents, Households, Island land area) with matching icons, bilingual titles and descriptions. Values start as “—” and are edited under **Home → Island statistics** (add, edit, reorder, hide/delete).
- Public home & content types: the Home hero introduces the island and Council (copy editable under Home page copy), followed by the island statistics. The latest official announcement is shown as a large **featured card** with publication date, category, summary, attachment indicator and a read-more link. Content is separated into **News** (community activities, achievements and events), **Announcements** (official Council information) and **Public notices** (applications, deadlines, tenders and consultation periods — announcement types `notices` and `procurement_tender`), each with its own public list page (`/#/announcements`, `/#/public-notices`, `/#/news`), CMS tab and link-preview label.
- Public services: manage the **Services** directory (description, eligibility, required documents, procedure, fees, processing time, department, contact) shown on the public services page (`/#/services`).

## Development

```bash
npm run dev
```

This starts Vite on `http://localhost:5173` and the API on port `3001`
(`tsx watch`). Vite proxies `/api` to the API server. Open `/#/admin` to use the CMS.

Other scripts:

- `npm run typecheck` — TypeScript for both the app and server.
- `npm run lint` — ESLint.
- `npm test` — installs into a temporary database and checks access control and the approval workflow.
- `npm run build` — production build into `dist/`.
- `npm start` — run the Express server (serves `dist/` when present).
- `npm run db:studio` — Prisma Studio.

## Production (single VPS)

Step-by-step deployment guides are in `docs/`:

- [Deployment guide 1 — VPS with Cloudflare origin certificate](docs/deployment-vps-cloudflare-origin.md). Everything runs on one VPS behind Cloudflare. **Recommended.**
- [Deployment guide 2 — Cloudflare Pages](docs/deployment-cloudflare-pages.md). Pages serves the built frontend and a Pages Function forwards `/api/*` to the API on a VPS. Cloudflare Pages cannot host the Express API, PostgreSQL or uploads by itself.

Give the app its own database user. Do not use the `postgres` superuser, and do
not let PostgreSQL listen on a public address (`listen_addresses = 'localhost'`):

```sql
CREATE ROLE gazette LOGIN PASSWORD '<long random password>';
CREATE DATABASE gazette OWNER gazette;
```

In `.env` set `NODE_ENV=production`, a new `ADMIN_PASSWORD` and a `SESSION_SECRET`
of at least 32 random characters. The server refuses to start otherwise.

```bash
# on the server, as the app user
npm ci
cp .env.example .env   # then fill it in; set NODE_ENV=production
npx prisma migrate deploy
npx prisma db seed     # only for the initial sample content
npm run build
npm start
```

The Express process listens on `127.0.0.1:3001` by default and serves both the
API and the built site. Put nginx (or Caddy) in front for TLS and to expose port
80/443. Example systemd unit:

```ini
[Unit]
Description=Republic Gazette
After=network.target postgresql.service

[Service]
Type=simple
User=gazette
WorkingDirectory=/srv/gazette
EnvironmentFile=/srv/gazette/.env
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Example nginx site:

```nginx
server {
  listen 80;
  server_name gazette.example.gov;
  # Media uploads are up to 25 MB; CMS backup restore archives up to 250 MB.
  client_max_body_size 260m;

  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Then issue a certificate (for example with `certbot --nginx`). In production the
server refuses to start with the example `ADMIN_PASSWORD` or `SESSION_SECRET`.

### Launch checklist

- Change the `admin` password under **Users** if it is weak. `ADMIN_PASSWORD` is only used when the account is first created, so editing `.env` later does not change it.
- Skip `prisma db seed` if you do not want the sample content, and delete any test records.
- Have a Dhivehi speaker review the interface and content.
- Every email and phone number entered under **People** is shown on the public Council page.
- Deactivate accounts that are not needed, and give each person their own.
- Point monitoring at `/api/health`; it returns 503 when the database is unreachable.
- Keep the app behind the reverse proxy (`HOST` stays `127.0.0.1`). Rate limits rely on the address the proxy reports.
- Do not copy `uploads/backups/` from a development machine to the server.
- Run `npm test` on a development machine (its database role needs `CREATEDB`; the production role should not have it).
- Take a backup and restore it once into another database before relying on it.

### Importing the old website

`scripts/import-old-site.mjs` copies the public content of the old
nellaidhoo.gov.mv site (people and photos, organisation chart, sittings,
announcements, gallery, documents, About text and their files) through the admin
API of a running server. It publishes what it imports.

```bash
node scripts/import-old-site.mjs --dry-run   # only reads the old site
SITE_URL=https://new.example.gov IMPORT_PASSWORD=... node scripts/import-old-site.mjs
```

It needs an account that can approve for both the Council and the WDC
(`IMPORT_USERNAME`, default `admin`). Progress is kept in
`uploads/old-site-import.<host>.json`, so a rerun only adds what is missing. The
old site has no start dates for members or dates for the gallery and documents;
the earliest council sitting date is used.

Run it before the old site is switched off, and run it again just before launch
to pick up newer items. Edits made on the old site to already imported items are
not copied.

### CMS backup and restore (development → production)

A Super Administrator can open **Admin → Backup & restore**:

1. **Download backup (.zip)** on the source site (for example your development
   machine). The archive contains all content and settings tables — site
   settings, pages, publications, announcements, projects, news, events,
   people, organisation structure and versions, terms, committees, sittings,
   resolutions, documents, reports, services, galleries, forms, navigation and
   translation settings — plus every uploaded file (logos, fonts, media and
   attachments).
2. On the target (production) server deploy the same application version and
   run `npx prisma migrate deploy` first. The restore checks that the database
   migration list matches the backup and refuses to run otherwise.
3. Open **Admin → Backup & restore** on the target, choose the `.zip`, tick the
   confirmation and click **Restore backup**, then reload.

Restore behaviour:
- Replaces all content/settings tables in one database transaction (IDs and
  relationships preserved, including reporting hierarchies) and then replaces
  the four uploaded-file folders with the files in the archive.
- **Never touches user accounts, roles, permissions or the audit log** on the
  target server, so production logins and history remain intact. Password
  hashes are not included in backups.
- Server limit: archive up to 250 MB. Behind Cloudflare, request uploads are
  capped by your plan (100 MB on Free/Pro): for larger archives restore via
  the VPS origin hostname/direct connection, or keep media within the limit.
- Always download a backup of production before restoring, and keep a copy of
  the archive off the server.

### Scheduled database and file backup

Back up the database and the `uploads/` directory together, on a schedule, to
another machine:

```bash
pg_dump --format=custom --file=gazette-$(date +%F).dump gazette
tar -czf uploads-$(date +%F).tar.gz -C /srv/gazette uploads
```

To restore into an empty database and the project directory:

```bash
pg_restore --no-owner --dbname=gazette gazette-YYYY-MM-DD.dump
tar -xzf uploads-YYYY-MM-DD.tar.gz -C /srv/gazette
```

### Uploaded files

Uploaded files are stored on disk under `uploads/` (random, content-unique file names) and served with immutable caching:

- `uploads/fonts/` — brand-kit font files for each text role, served at `/api/fonts/<file>`
- `uploads/logos/` — site logo images, served at `/api/logos/<file>`
- `uploads/attachments/` — publication, announcement, document and report files, served at `/api/attachments/<file>`
- `uploads/media/` — media library, gallery and page header files, served at `/api/media/<file>`

Only file names/metadata are stored in the database, so:

- run the server from the project root (the directory is resolved from `process.cwd()`);
- keep `uploads/` on persistent storage and include it in backups together with the database (the site falls back to built-in defaults if a file is missing);
- `uploads/` is gitignored and is **not** recreated by `prisma db seed`.

## Content model

- **Publication** — `docNumber` (unique), bilingual title/summary/body/tags,
  category (`law` / `regulation` / `guideline`), status (`in_force`, `amended`,
  `repealed`, `open_consultation`, `draft`), published and effective dates.
- **Project** — `reference` (unique), bilingual title/district/contractor/
  description, sector, award amount (millions), award/due dates, progress 0–100,
  status (`on_track`, `delayed`, `completed`, `at_risk`), and ordered milestones.
- **Milestone** — bilingual title, status, due date, sort order. Deleting a
  project deletes its milestones.
- **PublicationAttachment** — a named file linked to a publication, with MIME
  type, byte size, and sort order. Deleting a publication removes its files'
  database records; remove files from `uploads/` separately if needed.
- **SiteFont / FontStyle** — one optional uploaded font and one optional
  size/line-spacing override per text role (title, subtitle, heading, body,
  Dhivehi). The legacy Dhivehi font columns stay in sync with the Dhivehi slot.
- **PageText** — bilingual copy for the Home and About pages, stored as sparse
  overrides keyed by the translation key from `src/lib/strings.ts`. Only edited
  fields are stored; missing or blank values fall back to the built-in wording.

The CMS requires both English and Dhivehi values for required fields; the API
validates every payload and returns field-specific errors.

### Brand kit fonts and spacing

The **Brand kit fonts** tab in the CMS accepts WOFF2, WOFF, TTF or OTF files up
to 5 MB for each text role: title, subtitle, heading, body, and Dhivehi. The
file's signature is checked server-side (the extension is not trusted), the
previous file is deleted when a new one replaces it, and "Restore defaults"
removes the custom face, resets that role's size and line-spacing override, and
returns it to the default typography. Each uploaded font is applied through a role-specific CSS
variable (`--font-title`, `--font-subtitle`, `--font-heading`, `--font-body`,
`--font-dhivehi`); the Dhivehi slot takes precedence in Thaana text, so English
pages keep Plus Jakarta Sans / Inter.

Every role also has **Font size** (70–160%) and **Line spacing** (0.8–2.5)
controls. These persist even when no font file is uploaded and are applied as
scale/leading CSS variables on `<html>`. The body slot scales the root font
size, while the other roles scale their text directly. The per-role Reset
button returns size and line spacing to the original design without removing
an uploaded font; "Restore defaults" resets the font and spacing together.
Dhivehi text defaults to looser leading (1.8)
and normal tracking to prevent Thaana glyphs from overlapping in hero headings;
raise the Dhivehi line spacing further from the CMS if a custom face needs it.

### Home and About page copy

The **Home page** and **About page** tabs edit the public wording of those two
pages in English and Dhivehi. Each field shows the built-in text as a
placeholder; saved values override it, and leaving a field blank keeps the
built-in wording (a blank value is never shown). "Restore built-in text" clears
every override for that page after confirmation.

The API whitelists the editable keys per page (`server/pages.ts`, kept in sync
with `src/lib/pageFields.ts`), trims values, and rejects anything over 4000
characters. Copy supported by the editor covers the hero, hero statistics,
section headings and links, and the consultation banner on the Home page, plus
all About page text. The hero photograph can be replaced under **Page headers**.

## Notes

- `server/generated/` is generated by Prisma and gitignored.
- UI copy lives in `src/lib/strings.ts`; Home/About copy can be overridden in
  the CMS. The language toggle also switches layout direction (`dir="rtl"` for
  Dhivehi).
- The sample Dhivehi content is demo-quality and should be reviewed before launch.
