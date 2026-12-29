# Organisation Structure Module — Audit

Date: 2026-12-29
Scope: `I:\dev\gazzet` (Republic Gazette / Nellaidhoo Council website and CMS)

This audit was completed before any structural changes. It records what exists
today, what can be reused, and the gaps against the position-based organisation
module brief.

## 1. Repository overview

- **Stack:** React 18 + Vite + Tailwind CSS (public site and CMS in `src/`),
  Express 5 API (`server/`), PostgreSQL via Prisma 7 (`prisma/`).
- **Single server:** Express serves the API under `/api` and the built SPA from
  `dist/`; Cloudflare Pages uses the Function proxies in `functions/`.
- **CMS:** `/#/admin` (`src/pages/admin/AdminPage.tsx`) with tabbed workspace
  gated by RBAC permissions. UI copy is bilingual through `useLang()` (`t`, `pick`)
  and `src/lib/strings.ts`; `html lang/dir` switch for Dhivehi RTL.
- **Database:** local PostgreSQL 17 database `gazzet`, app role `gazette`
  (non-superuser), 28 migrations before this work. Existing data was imported
  from the old `nellaidhoo.gov.mv` site and must be preserved.
- **Deployment:** `docs/deployment-vps-cloudflare-origin.md`,
  `docs/deployment-cloudflare-pages.md`, README launch checklist.

## 2. Existing organisation-related schema

| Model / table | Purpose | Notes |
| --- | --- | --- |
| `OrgUnit` (`org_units`) | Legacy organisation chart nodes | `nameEn/Dv`, `roleEn/Dv`, `parentId` (self relation, `onDelete: Restrict`), `sortOrder`. **No person link, no dates, no positions, no publish state.** |
| `Person` (`people`) | People directory | `nameEn/Dv`, `titleEn/Dv`, biography, email, phone, `photoFile`, `isActive`. No relation to `OrgUnit`. |
| `Appointment` (`appointments`) | Council/WDC/staff role held by a person | `personId`, `body` (`council`/`wdc`/`staff`), free-text `positionEn/Dv`, `termId`, `startDate`, `endDate`, `isCurrent`, `sortOrder`. Not linked to `OrgUnit` or any chart position. |
| `Term` (`terms`) |Council/WDC term dates | referenced by appointments. |
| `Committee` / `CommitteeMembership` | Committees and members | separate module, uses `Person`. |
| `Sitting`, `Resolution` | Governance records | reference `Person` for presiding/attendance; workflow-controlled. |
| `MediaAsset` (`media_assets`) | Media library | files stored in `uploads/media/`, served at `/api/media/<file>`. |
| `WorkflowState` / `WorkflowAction` | Review/approval state + history | `WorkflowAction` keeps snapshots for published records; used by `server/workflow.ts`. |
| `AuditLog` | Admin action trail | `audit(user, action, entityType, entityId, detail?)`. |
| `User`, `Role`, `Permission`, `RolePermission` | RBAC | permissions seeded on startup in `server/authz.ts`. |

Current data in the development database (after old-site import):

- `people`: 15 rows (council, WDC and staff, most with photos in `uploads/media`).
- `appointments`: 15 current rows (`council` 4, `wdc` 3, `staff` 8).
- `org_units`: 32 rows — these are actually **person + role nodes** copied from
  the old site's chart, e.g. "Mohamed Ilham / Council President" as a root with
  children such as "Aishath Azima / WDC President", "Ibrahim Nizar /
  Secretary General", etc. Some people appear more than once (e.g. Mohamed Ilham
  as Council President and Council Member; Ibrahim Nizar twice). There are no
  dates or units/departments.

## 3. Existing backend routes and rules

### Organisation chart (legacy)
- `GET /api/admin/structure` (`people.manage`) — all `org_units` flat list.
- `POST /api/admin/structure`, `PUT /api/admin/structure/:id` — validates that
  moving a unit under a descendant would create a cycle; parent must exist.
- `DELETE /api/admin/structure/:id` — blocked when children exist.
- `GET /api/structure` (public) — returns all `org_units` live, **including
  unapproved edits**. Consumed by `fetchStructure()` and `StructurePage`.
- `scripts/import-old-site.mjs` posts old-site chart entries to
  `/admin/structure`; `prisma/seed.ts` does not create organisation data.

### People
- `GET/POST/PUT/DELETE /api/admin/people...` (`people.manage`) with
  `Person.photoFile` handling; `POST /api/admin/people/:id/photo` uploads through
  `server/media.ts` (`uploads/media`, random names, `/api/media/<file>` URLs),
  `DELETE /api/admin/people/:id/photo` removes. `GET /api/people` is public and
  exposes active people with appointments (used by Council page).
- `PersonPhoto` component in `src/pages/admin/RecordFiles.tsx` handles upload /
  remove. `PeopleManager`, `PersonForm`, `AppointmentsEditor` live inside
  `AdminPage.tsx` (not exported).

### Auth, permissions, workflow
- Session cookie signed with `SESSION_SECRET`, scrypt password hashes, CSRF
  same-origin check on mutations, login/form/translation rate limits.
- Default roles: `SUPER_ADMIN` (all permissions), `CONTENT_EDITOR`
  (content modules + `people.manage`, `branding.manage`, `nav.manage`,
  `fonts.manage`, `media.manage`), `CONTENT_REVIEWER` (reviewed content +
  `content.publish`), `COUNCIL_APPROVER`/`WDC_APPROVER` (sittings/resolutions +
  `content.publish` + their body approval), `COUNCIL_SECRETARIAT`,
  `CONTENT_AUTHOR`, `VIEWER`.
- `server/workflow.ts` provides `WORKFLOW_TYPES` (news, events, services,
  galleries, reports, sittings, resolutions), `workflowGuard`,
  `workflowChildGuard`, `workflowRouter` (`/api/admin/workflow/...`) with
  submit → approve / request-changes → publish, and `ReviewManager` in the admin
  "Review" tab (`content.publish`) reading `GET /workflow/queue`.
- Validation helpers in `server/validation.ts` (`text`, `oneOf`, `integer`,
  `dateOnly`, `uuids`, `ApiError`), `audit()` for audit logs.

## 4. Existing UI

- Public: `src/pages/StructurePage.tsx` — fetches `/api/structure`, renders a
  plain nested list (`Branch`) of units with name/role. No photos, no positions,
  no vacant state, no hierarchy connectors, no language/ RTL layout polish, no
  list view toggle, no last-updated, no empty/published gating beyond empty text.
- Admin: `src/pages/admin/StructureManager.tsx` — simple list of units with
  add/edit/delete and the two bilingual fields `nameEn/Dv`, `roleEn/Dv`, parent
  select, sort order. Tab label `admin.tab.structure` ("Organisation chart"),
  permission `people.manage`.
- Design system: Tailwind tokens `primary-*`/`accent-*` (runtime CSS variables),
  `ink-*`, `sand-*`; cards `rounded-2xl border border-ink-100 bg-white shadow-card`;
  pill buttons; `BilingualField`, `Field`, `SelectField`, `TranslatableInput`
  (with AI translate icon) in `src/components/admin/Fields.tsx`; icons from
  `lucide-react`; `fetchStructure()` in `src/lib/api.ts`.
- Media URL helper `mediaUrl(file)` → `/api/media/<file>`; person photo URL in
  DTO is `photoUrl`; public people endpoint exists.

## 5. Gaps against the brief

| Requirement | Current state |
| --- | --- |
| Units as departments/offices | Legacy `org_units` are person/role nodes, no unit type, code, description or active flag. |
| Positions independent of people | Missing — a "position" is just a legacy node's role text. |
| Vacant positions | Impossible — a vacant role simply has no node. |
| Position assignments with history | Missing — `Appointment` is unrelated free text. |
| Circular reporting prevention | Only unit parent cycle check exists; no position reporting. |
| Conflicting active assignments | Not enforced; legacy chart has the same person on several nodes. |
| Organisation versions / drafts / approvals / publication | Missing — public page serves live table, so any edit is immediately public. |
| Published versions immutable | Missing. |
| Public chart features (photos, vacant styling, connectors, chart/list switch, RTL, mobile, last updated) | Missing. |
| CMS dashboard, tree/list view, preview, draft & publish workflow | Missing. |
| Position-based migration of existing data | Missing; existing 32 chart nodes and 15 people must be converted safely, not dropped. |

## 6. Reusable infrastructure and conventions

- `Person` directory + photo upload/remove (`media.ts`, `RecordFiles.tsx`) —
  reuse for holders and photographs; no new image store needed.
- People CRUD API `/api/admin/people` — reuse for People management sub-tab.
- `Fields.tsx` (`BilingualField`, `TranslatableInput`, `Field`, `SelectField`,
  `inputClass`) and existing Tailwind design tokens for all new forms.
- `adminApi` request wrapper + `errorMessage` in `src/lib/api.ts`; token-auth
  through `src/lib/api.ts` fetch wrapper; add typed methods there.
- `useLang()` / `strings.ts` / `pick` for bilingual labels, `html[lang='dv']`
  RTL styles; use logical CSS utilities (`ms-`, `ps-`, `border-s`, etc.).
- `audit()`, `ApiError`, validation helpers and RBAC middleware
  (`requirePermission`, `requireAuth`, `requireSameOrigin`).
- Workflow pattern: `people.manage` to edit, `content.publish` to approve,
  submit → approve / request changes → publish, history snapshots.
- Existing workflow action/history tables (`WorkflowAction` generic
  `entityType`/`entityId`) can record organisation version history; existing
  `ReviewManager` can list pending organisation versions.
- Existing migration tooling (`prisma migrate deploy`, `prisma generate`,
  additive SQL migrations), smoke test harness `scripts/smoke.test.mjs`.

## 7. Risks and constraints

1. **Legacy importer and legacy endpoints** depend on `org_units` and
   `/api/admin/structure`. Keep the legacy table/routes intact (documented as
   legacy) and do not reuse the table destructively.
2. **Existing data must be preserved**: 32 chart nodes, 15 people, photos and
   all other modules. Migration must be additive, idempotent and produce an
   initial **published** structure version so the public page continues to show
   real content after deployment.
3. **Public exposure**: public endpoints must only return the latest published
   snapshot; drafts, working edits, internal notes and contact details must not
   leak. The current `/api/structure` serves live unapproved data and will be
   changed to published-only while keeping status `200` and a compatible shape
   for existing consumers/tests.
4. **Same person, multiple roles**: legacy chart includes people in more than
   one node. We allow multiple current assignments per person across different
   positions, but enforce at most **one current assignment per position** and
   no duplicate current person+position pair, so the migration preserves all
   existing records without violating invariants.
5. **Photo storage**: reuse `uploads/media`; public snapshot includes only
   `photoUrl`, names, position data — not email, phone or biography.
6. **Cycles**: enforce no cycles in unit hierarchy and position reporting in
   backend transactions; also filter invalid options in the UI.
7. **Approval**: the module must use existing `content.publish` permission and
   reviewer roles; approvers lacking `people.manage` still need read access and
   the ability to approve/request changes, so the organisation tab will be
   visible to `people.manage` or `content.publish` users.

## 8. Proposed work (summary, detailed in ARCHITECTURE)

1. Add additive Prisma models `OrganisationUnit`, `OrganisationPosition`,
   `PositionAssignment`, `OrganisationVersion` (+ enum), relations on `Person`,
   and partial unique indexes preventing conflicting current assignments.
2. Build `server/organisation.ts` for snapshots, fingerprinting, validation
   (cycles, conflicts), lifecycle and serialisation; mount `/api/admin/organisation`
   routes and change public `/api/structure` to serve the latest published
   snapshot for `/#/structure`.
3. Migrate legacy data deterministically into units / positions / assignments
   and create published v1 in an idempotent script; keep legacy table untouched.
4. Rebuild the CMS tab as an Organisation dashboard with working Structure
   tree/list, Positions & assignment management, reused People manager,
   public-style Preview, Versions (draft → submit → approve/request changes →
   publish/archive) and read-only published versions; integrate pending versions
   into the Review tab.
5. Rebuild `StructurePage` as a responsive bilingual chart with leadership
   cards, department trees with connectors, circular photos, clear vacant
   styling, chart/list toggle, RTL support, print-friendly styles and last
   updated information.
6. Add smoke tests for invariants, permissions, immutability and public
   published-only exposure; update README and module documentation.

## 9. Files expected to change / be added

- Added docs: `ORGANISATION_MODULE_AUDIT.md`, `ORGANISATION_MODULE_ARCHITECTURE.md`,
  `ORGANISATION_MODULE_IMPLEMENTATION.md`, `ORGANISATION_MODULE_TESTING.md`.
- Schema/migration: `prisma/schema.prisma`, additive migration(s), migration
  script `scripts/migrate-organisation.ts`.
- Backend: `server/organisation.ts` (new), `server/routes/admin.ts`,
  `server/routes/public.ts`, `server/serialize.ts`, possibly `server/authz.ts`.
- Frontend: `src/lib/types.ts`, `src/lib/api.ts`, `src/lib/strings.ts`,
  `src/pages/StructurePage.tsx`, new chart component(s), new
  `src/pages/admin/StructureManager.tsx` + `OrganisationChart.tsx`, extracted
  `PeopleManager.tsx`, `src/pages/admin/AdminPage.tsx`, `Workflow.tsx`.
- Tests/docs: `scripts/smoke.test.mjs`, `README.md`, existing deployment guides
  as needed.
