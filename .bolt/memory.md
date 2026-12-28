# Project memory

## Product intent & audience

- Government office publication website/web app (Vite + React + Express).
- Two core surfaces: a library of laws, guidelines and regulations; and an "awarded project progress" page tracking public contracts (modeled after finance.gov.mv's awarded projects section).
- Audience: general public, contractors, and journalists consuming official records. Staff publish and update content through an in-app CMS at `/#/admin`.
- Bilingual by design: every content field is stored and edited in English and Dhivehi; visitors switch language site-wide, and Dhivehi renders right-to-left.
- Content lives in PostgreSQL via Prisma (Prisma 7, `prisma-client` generator, `@prisma/adapter-pg`). Seed data is sample content pending real records.

## Brand personality & voice

- Modern, official, approachable — styled after Maldivian government/ministry sites (presidency.gov.mv, finance.gov.mv), not a printed gazette.
- Voice implied by content structure: formal document titles, statuses ("In force", "Amended", "Repealed", "Open for comment"), correction policy on About page.

## Visual design & UX direction

- **Aesthetic:** modern Maldivian-government style — rounded/card-based, not the earlier ink-on-paper gazette look.
- **Palette:** deep ocean-blue tones with warm gold accents; white rounded cards on soft backgrounds.
- **Typography:** Plus Jakarta Sans headings, Inter body, Noto Sans Thaana for Dhivehi. Staff can replace the Dhivehi typeface from the CMS (see below).
- **UI language:** rounded-2xl/3xl cards with soft shadows that lift on hover; pill-shaped nav with floating active tab; pill filters and buttons; avoid sharp/hairline gazette styling.
- **Home:** rounded full-width photo hero (aerial Maldivian coastal image) with deep-blue overlay, pill badge, headline stats over image.
- **Publications:** card-based grid, type filters, bilingual search, status badges, detail drawer (rounded) with full document text.
- **Projects:** dark hero card with summary stat tiles (total awarded value, avg completion); project cards with colored progress bar, sector emoji chip, expandable milestone timeline, delay/at-risk flagging, sorting.
- **About:** mandate + correction policy, rounded styling.
- **Routing:** hash-based routing (no router package); `#/admin` is the CMS.
- **RTL:** logical spacing utilities and `rtl:` variants; the site sets `<html lang>`/`dir` from the selected language.

## Decisions, constraints & rationale

- Supabase was fully removed in favour of self-hosted PostgreSQL + Prisma on a bare-metal VPS (Docker is not planned).
- Bilingual content is stored as paired `*_en` / `*_dv` columns rather than a translations table — simpler CRUD, explicit editorial parity.
- Admin auth is a single office password, compared in constant time, with an HMAC-signed httpOnly session cookie (8h), an in-memory login rate limit, and a same-origin guard on mutations.
- The API server is Express 5 run with `tsx` in both dev and production; in production it also serves `dist/`.
- UI strings live in `src/lib/strings.ts` and are translated site-wide via `src/lib/i18n.tsx` (`t`, `pick`, language toggle persisted in localStorage).
- Home and About copy is editable from the CMS via a sparse `page_texts` table (`PageText`: `page`, `key`, `value_en`, `value_dv`, unique on `page+key`). Keys are the existing translation keys, so a missing/blank row falls back to `t(key)` and the pages never render empty. The server whitelists keys per page and caps values at 4000 characters; a blank pair deletes the row, and `DELETE /api/admin/pages/:page` resets a page to the built-in text. The hero photo bytes are not editable.
- Visitors are read-only; staff use the CMS.
- Shared form controls in `src/components/admin/Fields.tsx` keep the CMS visually consistent with the public site.
- Brand fonts are managed per text role (`title`, `subtitle`, `heading`, `body`, `dhivehi`) in the CMS; `site_fonts` stores one row per slot, files go to `uploads/fonts/` with slot-prefixed random names, and `GET /api/settings` returns `{ fonts, fontStyles, dhivehiFont, branding, nav }`. The legacy `/api/admin/font` endpoints still target the `dhivehi` slot and keep the old `site_settings.dhivehiFont*` columns in sync. Validation is by magic bytes (WOFF2/WOFF/TTF/OTF), capped at 5 MB, and the previous file is deleted on replace/remove. Uploaded faces are injected as `@font-face` and exposed through `--font-*` variables; Dhivehi takes precedence under `html[lang='dv']`, with Noto Sans Thaana as fallback.
- `site_font_styles` stores an optional `sizePercent` (70–160) and `lineHeight` (0.8–2.5) per font slot via `PUT /api/admin/fonts/:slot/style` (100/null deletes the row). The client applies these as `--scale-*`/`--lh-*` variables on `<html>`; body scales the root font size. Dhivehi defaults to loose leading (1.8) and normal tracking so Thaana hero headings no longer overlap.
- Publications can have attachments (`publication_attachments`) uploaded from the publication form; files live in `uploads/attachments/` (magic-byte/extension checked, 10 MB max) and are rendered as downloads on the public detail page.
- `uploads/` is gitignored and must be backed up with the database; the server resolves it from `process.cwd()`, so production must start in the project root.
- `vite.config.ts` sets `envDir: false` so the server's `.env` (`NODE_ENV=development`) cannot leak into the client build and ship React's development bundle.

## Open questions & assumptions

- All content is placeholder seed data (7 documents, 7 projects) — real laws/projects/office name not yet supplied.
- Dhivehi strings and seed translations are demo-quality and should be reviewed by a native speaker before launch.
- Consultations currently display a comment CTA that directs people to the Registry; there is no online comment submission flow.
- Deployment target is a single bare-metal VPS with local PostgreSQL; TLS/nginx termination is expected but left to the operator.
