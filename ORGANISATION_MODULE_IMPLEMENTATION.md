# Organisation Structure Module — Implementation Report

Date: 2026-12-29

> **Upgrade note (2026-12-31):** position groups, individual post slots, grades,
> employment types, effective dates, establishment reporting and the endorsed
> Nellaidhoo Council configuration are documented in `ORGANISATION_MODULE_V3.md`.

## 1. Status

All seven phases are complete:

1. Repository audit — `ORGANISATION_MODULE_AUDIT.md`.
2. Database and backend — new additive schema, snapshot engine, API routes.
3. CMS — Organisation dashboard, Structure builder (Tree/List), assignments,
   People (reused manager), Preview, Versions.
4. Approval and publication — draft → submit → approve/request changes →
   publish; pending organisations appear in the existing Review tab; published
   versions are immutable snapshots.
5. Public website — new responsive bilingual chart with leadership cards,
   department hierarchies, circular photos, vacant positions, connectors,
   chart/list switch, RTL support, print styles and last-updated date.
6. Existing-data migration — idempotent script migrated the 32 legacy chart
   entries and produced published version 1.
7. Automated testing and verification — smoke tests extended and passing.

## 2. Database changes (additive only)

Migration: `prisma/migrations/20261229120000_organisation_module/migration.sql`

New tables:

- `organisation_units` — departments/offices/committees
  (`code`, bilingual name/description, `kind`, optional `parent_id`,
  `sort_order`, `is_active`).
- `organisation_positions` — first-class positions
  (`unit_id`, `code`, bilingual title/description, `category`,
  `is_leadership`, optional `reports_to_position_id`, `sort_order`,
  `is_active`).
- `position_assignments` — assignment history
  (`position_id`, `person_id`, `assignment_type`, `start_date`, `end_date`,
  `is_current`, `notes`).
- `organisation_versions` — version snapshots and lifecycle
  (`version_number` unique, bilingual title, `status`, `snapshot` JSONB,
  `change_summary`, author/submitter/approver names and timestamps).

Indexes and constraints:

- Partial unique index `position_assignments_one_current_per_position` on
  `position_assignments(position_id) WHERE is_current = true` — a position can
  never have two current holders; a vacant position simply has no current row.
- Foreign keys: `organisation_units.parent_id` and
  `organisation_positions.reports_to_position_id` use `ON DELETE RESTRICT`
  (hierarchy is never silently orphaned); `position_assignments.person_id`
  restricts person deletion; `position_assignments.position_id` cascades only
  when a position with no history is explicitly deleted.
- Existing tables (`org_units`, `people`, `appointments`, etc.) are unchanged
  except for the relation field on `Person` (no column added).

Migration commands used locally:

```bash
npx prisma migrate deploy
npx prisma generate
```

### Legacy data migration

Script: `scripts/migrate-organisation.ts` (npm script
`npm run db:migrate-organisation`). It is idempotent (exits if any
organisation unit, position or version already exists) and does not modify
legacy tables.

Result on the existing development database:

- 3 units created: **Council**, **Women's Development Committee**,
  **Council Secretariat**.
- 32 positions created from the 32 legacy `org_units` chart entries
  (`LEGACY-001` … `LEGACY-032`), classified into leadership/management/officer/
  support by title; legacy role titles and Dhivehi names preserved.
- 28 reporting links restored from legacy `parent_id` relationships (the
  remaining 4 legacy roots stay at the top of their unit).
- 29 people: the 15 existing `people` records were matched by name; 14 new
  people records were created for chart names that were not yet in the People
  directory (photos remain empty for those until uploaded).
- 32 current assignments created (start date taken from each person's current
  appointment when present, otherwise 2026-12-29).
- 1 published version (Version 1, "Initial structure migrated from the legacy
  organisation chart") so the public page immediately shows the real data.
- Legacy `org_units` rows: unchanged.

Production upgrade order (existing sites):

```bash
npx prisma migrate deploy
npm run db:migrate-organisation
# restart the app service
```

If a fresh production site first imports the old site (which fills the legacy
`org_units` table) and the new module is still empty, run
`npm run db:migrate-organisation` once after the import.

## 3. Backend implementation

Files added:

- `server/organisation.ts` — snapshot builder (`buildWorkingSnapshot`), public
  structure payload, DTOs, fingerprinting, hierarchy cycle checks, working
  stats, unpublished-change detection.
- `server/routes/organisation.ts` — Express router mounted at
  `/api/admin/organisation` inside the authenticated admin router.

### Permission model

| Action | Permission |
| --- | --- |
| View working structure / overview / preview / versions | `people.manage` **or** `content.publish` |
| Create/edit/delete units and positions | `people.manage` |
| Assign, replace, end or correct assignments | `people.manage` |
| Save/refresh draft, submit, withdraw, discard draft | `people.manage` |
| Approve & publish, request changes, review queue | `content.publish` |
| People CRUD and photo upload | existing `people.manage` routes |

Other guarantees:

- Creating/editing a unit validates that the parent chain never reaches the
  unit itself; the same check runs for position reporting lines.
- Assigning to an occupied position without `replace: true` returns `409` with
  the current holder's name. Replacing ends the previous assignment on the new
  start date (kept in history). Future start dates are not accepted by the UI.
  A unique-constraint violation (concurrent request) also returns `409`.
- Ending an assignment sets `end_date` and `is_current = false`; it never
  deletes history. Historical assignments cannot be deleted via the API
  (`409`); a mistaken current assignment can be removed.
- Positions with reporting children, or any assignment history, cannot be
  deleted — deactivate instead (`409`). Units with children or positions cannot
  be deleted (`409`).
- Deleting a person through `/api/admin/people/:id` is refused with `409` when
  they have position assignments/history.
- Version rules:
  - At most one open draft (`draft` or `changes_requested`) exists; saving a
    draft upserts that open draft and captures the current working structure.
  - `submit` refreshes the snapshot from working data and freezes it as
    `submitted`.
  - `approve` publishes the stored snapshot untouched, archives the previous
    published version and records approver/date. No endpoint edits or deletes
    `submitted`, `published` or `archived` versions.
  - `request-changes` requires a comment and moves `submitted` →
    `changes_requested`; editors refresh and resubmit.
  - Every transition writes a `WorkflowAction` row (`entityType =
    'organisation'`) and an `AuditLog` entry.
- Public `/api/structure` returns only the latest `published` version's
  snapshot (or an empty structure payload). Drafts, working edits, internal
  notes, emails, phones and biographies never appear in it.

## 4. CMS implementation

`src/pages/admin/StructureManager.tsx` replaces the old simple chart manager
under the existing **Organisation chart** admin tab. The tab is now visible to
users with `people.manage` or `content.publish`; read-only reviewers see the
structure without edit controls.

- **Dashboard** — stats (units, positions, filled, vacant, people), published
  version details, working draft summary, "unpublished changes" indicator,
  pending review card with Approve & publish / Request changes for approvers,
  quick links to Structure/Preview/Versions.
- **Structure** — Tree view and List view of the working structure. Add/edit/
  delete units (bilingual name/description, code, kind, parent with descendant
  exclusion, order, active) and positions (unit, bilingual title/description,
  category, leadership flag, reports-to with cycle exclusion, code, order,
  active). Each position card shows holder/vacant state, assignment type and
  start date; actions: Edit, Assign / Replace holder, End assignment,
  History, Delete (only when no history/children). Assignment panel enforces
  person selection, type, start date, internal notes and replacement warning.
- **People** — reuses the existing People manager (`src/pages/admin/PeopleManager.tsx`,
  extracted unchanged from `AdminPage.tsx`), so person CRUD, appointments and
  photo upload/remove use the existing APIs and media storage.
- **Preview** — renders the live working structure with the same public chart
  component under a clear "not published" banner.
- **Versions & publishing** — save/refresh draft snapshot (title EN/DV, change
  summary), submit, withdraw, discard draft, approve & publish, request changes
  with comment; published/archived versions are read-only and show immutable
  notices and snapshot stats.

Existing **Review** tab (`src/pages/admin/Workflow.tsx`) now also lists
submitted organisation versions (via `/admin/organisation/review-queue`) with a
collapsible full chart preview and the same approve / request-changes actions.

New UI strings were added to `src/lib/strings.ts` in English and Dhivehi.

## 5. Public website implementation

- `src/pages/StructurePage.tsx` now loads the published snapshot and renders
  the existing `PageHero` (page key `structure`) plus the shared
  `OrganisationChart` component.
- `src/components/OrganisationChart.tsx` (shared by public page and CMS
  preview/review):
  - Leadership section with prominent cards (circular photo or initials
    fallback, name, position title, acting/interim badge).
  - Department sections per unit with description and a reporting tree built
    from `reportsToPositionId`; reporting connectors via CSS borders and the
    `.org-branch` pseudo-element (logical properties mirror in RTL).
  - Vacant positions are first-class cards: dashed amber border, hollow avatar
    icon, "Vacant" badge and notice text; occupied cards show the holder.
  - Chart / List view switch (both available on all screen sizes), Print
    button with print-friendly CSS (`break-inside: avoid`).
  - Last updated date from the published version (or preview generation time).
  - Cross-unit reporting lines show a "Reports to: …" hint.
  - Uses `useLang` for English/Dhivehi labels and logical CSS utilities
    (`ms-`, `ps-`, `border-s`, `inset-inline-start`) for correct RTL layout.
- Empty state: existing `structure.empty` message when nothing is published.

## 6. Files changed / added

Added:

- `ORGANISATION_MODULE_AUDIT.md`, `ORGANISATION_MODULE_ARCHITECTURE.md`,
  `ORGANISATION_MODULE_IMPLEMENTATION.md`, `ORGANISATION_MODULE_TESTING.md`
- `prisma/migrations/20261229120000_organisation_module/migration.sql`
- `server/organisation.ts`, `server/routes/organisation.ts`
- `scripts/migrate-organisation.ts`
- `src/components/OrganisationChart.tsx`
- `src/pages/admin/PeopleManager.tsx` (extracted from `AdminPage.tsx`)

Modified:

- `prisma/schema.prisma` — new models/enum, `Person.positionAssignments`
  relation, legacy `OrgUnit` untouched.
- `package.json` — `db:migrate-organisation` script.
- `server/routes/admin.ts` — mounts `/organisation` router; person delete guard.
- `server/routes/public.ts` — `/structure` serves published snapshot.
- `src/lib/types.ts` — organisation types; legacy `OrgUnitInput` renamed
  `LegacyOrgUnitInput`.
- `src/lib/api.ts` — `fetchStructure()` new payload, `adminApi.organisation.*`.
- `src/lib/strings.ts` — public chart labels and translation keys.
- `src/pages/StructurePage.tsx`, `src/pages/admin/StructureManager.tsx`
  (rewritten), `src/pages/admin/AdminPage.tsx` (PeopleManager import, tab
  permission, removed duplicated block), `src/pages/admin/Workflow.tsx`
  (organisation review items), `src/index.css` (connector/print styles).
- `scripts/smoke.test.mjs` — organisation tests; resilient test DB cleanup.
- `README.md`, `docs/deployment-vps-cloudflare-origin.md` — module and
  migration notes.

## 7. Decisions and outstanding notes

- **Multiple roles per person:** a person may hold more than one current
  position (e.g. legacy chart lists Mohamed Ilham as Council President and
  Council Member; some members hold two roles). The module enforces **one
  current holder per position** and prevents duplicate current assignment to
  the same position; it does not block a person from holding two different
  positions.
- **Legacy endpoints kept:** `/api/admin/structure` (old `org_units` CRUD) and
  `scripts/import-old-site.mjs` still work unchanged for compatibility. The old
  and new admin UI no longer use the legacy endpoint; after importing old-site
  chart data into a production database, run `npm run db:migrate-organisation`
  while the new tables are empty.
- **Seed:** `prisma db seed` still seeds only publications/projects. A fresh
  install without legacy data starts with an empty organisation module until
  staff add units or run the importer + migration.
- **Snapshot history UI:** version metadata, status and stats are shown; a
  detailed per-version change log view is available in the Audit log, while the
  `WorkflowAction` rows for organisation versions are stored for future
  timeline UI.
