# Organisation Structure Module — Architecture

Date: 2026-12-29

> **Upgrade note (2026-12-31):** the module now uses position groups with
> individual post slots (grades, employment types, effective dates and approved
> quantities). See `ORGANISATION_MODULE_V3.md` for the current data model and
> the endorsed Nellaidhoo Council structure configuration. This document
> remains as the original module architecture reference.

## 1. Principles

- **Additive only:** existing tables (`org_units`, `people`, `appointments`,
  `terms`, `committees`, etc.), existing routes and existing modules stay
  untouched. Legacy `org_units` remains for old-site import and historical
  reference.
- **Position-based:** a *position* is a first-class record belonging to an
  *organisation unit*. A position has at most one *current assignment* to a
  *person*. **No current assignment = vacant position** — a normal, displayed
  state, never a missing person.
- **Reuse:** people directory and photo upload (`uploads/media`, `PersonPhoto`)
  are reused unchanged; UI uses existing Tailwind tokens and `BilingualField` /
  `Field` / `Input` building blocks; permissions use existing RBAC; approval
  uses existing `content.publish` permission and audit/workflow history tables.
- **Published snapshots:** the public reads only the latest **published**
  `OrganisationVersion.snapshot` (immutable JSON). Draft working data never
  reaches public APIs.
- **Safe invariants:** cycles are rejected; concurrent writes that conflict with
  a current assignment are rejected by the API and by partial unique indexes in
  PostgreSQL.

## 2. Data model (new tables)

### `OrganisationUnit` (`organisation_units`)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `code` | text unique, nullable | optional staff code |
| `name_en`, `name_dv` | text | bilingual unit name |
| `description_en`, `description_dv` | text default `''` | optional description |
| `kind` | text default `department` | `secretariat` \| `department` \| `office` \| `committee` \| `other` |
| `parent_id` | UUID nullable → `organisation_units.id` (`onDelete: Restrict`) | optional unit hierarchy |
| `sort_order` | int default 0 | |
| `is_active` | bool default true | inactive units are omitted from snapshots |
| `created_at`, `updated_at` | timestamptz | |

### `OrganisationPosition` (`organisation_positions`)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `unit_id` | UUID → `organisation_units.id` (`Restrict`) | owning unit |
| `code` | text unique, nullable | optional reference code |
| `title_en`, `title_dv` | text | position titles (e.g. "Council President") |
| `description_en`, `description_dv` | text default `''` | role summary |
| `category` | text default `officer` | `leadership` \| `management` \| `officer` \| `support` |
| `is_leadership` | bool default false | shown in the public leadership row |
| `reports_to_position_id` | UUID nullable → `organisation_positions.id` (`Restrict`) | reporting line |
| `sort_order` | int default 0 | order among siblings |
| `is_active` | bool default true | inactive positions are omitted from snapshots |
| `created_at`, `updated_at` | timestamptz | |

### `PositionAssignment` (`position_assignments`)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `position_id` | UUID → `organisation_positions.id` (`Cascade`) | |
| `person_id` | UUID → `people.id` (`Restrict`) | |
| `assignment_type` | text default `permanent` | `permanent` \| `acting` \| `interim` |
| `start_date` | date | required |
| `end_date` | date nullable | set when ended |
| `is_current` | bool default true | current holder flag |
| `notes` | text default `''` | optional internal note (never published) |
| `created_at`, `updated_at` | timestamptz | |

**Invariants**
1. At most one `is_current = true` row per `position_id` — enforced by
   partial unique index `position_assignments_one_current_per_position`
   (`WHERE is_current`) and by transactional API checks.
2. A person cannot hold the same position twice concurrently (follows from 1).
   A person may hold several different positions concurrently (e.g. elected
   member and committee liaison) — this preserves legacy data.
3. Ending an assignment sets `is_current = false`, fills `end_date` and keeps
   the row forever (history).
4. `position.reports_to_position_id` must not point to itself or a descendant
   (server walks the chain inside the transaction).
5. `unit.parent_id` must not point to itself or a descendant (same rule).
6. Position cannot be deleted once it has assignment history or child
   positions — deactivate instead. Unit cannot be deleted with child units or
   positions.
7. Person with position assignments cannot be deleted through the People API;
   assignments must be ended/removed first.

### `OrganisationVersion` (`organisation_versions`)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `version_number` | int unique | 1, 2, 3 … |
| `title_en`, `title_dv` | text | defaults "Organisation structure" / Dhivehi |
| `status` | enum `OrganisationVersionStatus` | `draft`, `submitted`, `changes_requested`, `published`, `archived` |
| `snapshot` | JSONB | immutable once submitted/published; contains the full public-safe payload plus `fingerprint` |
| `change_summary` | text default `''` | what changed in this version |
| `created_by_name` | text | snapshot author |
| `submitted_at`, `submitted_by_name` | timestamptz / text | |
| `approved_at`, `approved_by_name` | timestamptz / text | |
| `published_at` | timestamptz nullable | set on approval (status published) |
| `created_at`, `updated_at` | timestamptz | |

**Lifecycle**
```
(working records edited) ──save draft──▶ draft ──submit──▶ submitted
                                              ▲                 │
                                              │           ┌─────┴─────┐
                                       changes_requested  approve   request-changes
                                              │           ▼
                                              └───── changes_requested
                                                          │
                                                          ▼
                                                     published ──(next publish)──▶ archived
```
- Only one open draft (`draft` or `changes_requested`) may exist at a time;
  saving a draft snapshots the **current working structure** (active units and
  positions with current assignments).
- `submit` refreshes the snapshot from working records and freezes it.
- `approve` (`content.publish`) publishes that frozen snapshot; the previously
  published version becomes `archived` (still read-only). Published/archived
  versions cannot be edited or deleted.
- `request-changes` (`content.publish`, comment required) returns the version
  to `changes_requested`; editors can refresh and resubmit.
- History entries (who/when/comment/status transition) are recorded in the
  existing `WorkflowAction` table with `entityType = 'organisation'` and
  `entityId = version.id`; all mutations also write `AuditLog` entries.

## 3. Snapshot payload (public-safe, stored in JSONB)

```ts
interface OrganisationSnapshot {
  schema: 1;
  fingerprint: string;            // sha256 of units+positions+holders
  generatedAt: string;            // ISO when the working structure was captured
  titleEn: string;
  titleDv: string;
  units: Array<{
    id: string; code: string | null;
    nameEn: string; nameDv: string;
    descriptionEn: string; descriptionDv: string;
    kind: string; parentId: string | null; sortOrder: number;
  }>;
  positions: Array<{
    id: string; unitId: string; code: string | null;
    titleEn: string; titleDv: string;
    descriptionEn: string; descriptionDv: string;
    category: string; isLeadership: boolean;
    reportsToPositionId: string | null; sortOrder: number;
    vacant: boolean;
    holder: null | {
      personId: string; nameEn: string; nameDv: string;
      photoUrl: string | null; assignmentType: string; startDate: string;
    };
  }>;
  stats: { units: number; positions: number; filled: number; vacant: number };
}
```

- Only active units/positions are included. A position whose reporting target
  is missing/inactive is published as top-level (`reportsToPositionId: null`).
- Holder objects contain only public directory fields; no email/phone/bio/notes.
- Public `GET /api/structure` returns the latest published snapshot plus
  `versionNumber`, `publishedAt`, `approvedByName`, or an empty structure
  payload when nothing is published yet.

## 4. Backend modules and API

New files `server/organisation.ts` (snapshot/DTO/integrity helpers) and `server/routes/organisation.ts` (router):
- `buildWorkingSnapshot()` — loads active units and positions with current
  assignments + people, computes fingerprint and stats.
- `snapshotFromVersion(row)` / DTO helpers.
- Validation helpers for unit/position/assignment payloads (`ApiError` 400/409).
- Permission helpers: `canManageOrganisation = people.manage`,
  `canApproveOrganisation = content.publish`.
- `recordVersionAction(...)` writes `WorkflowAction` entries.

Admin routes in `server/routes/admin.ts` (all under authenticated
`requireAuth, requireSameOrigin`):
| Method & path | Permission | Purpose |
| --- | --- | --- |
| `GET /api/admin/organisation` | `people.manage` or `content.publish` | Working data: units, positions (with current + historical assignments), stats, `hasUnpublishedChanges` |
| `POST /api/admin/organisation/units`, `PUT/DELETE /units/:id` | `people.manage` | Unit CRUD with parent cycle validation; delete blocked by children/positions |
| `POST /api/admin/organisation/positions`, `PUT/DELETE /positions/:id` | `people.manage` | Position CRUD with cycle validation; delete blocked by children/history |
| `POST /api/admin/organisation/positions/:id/assignments` | `people.manage` | Assign person (or replace current holder when `replace: true`); date/conflict validation |
| `POST /api/admin/organisation/assignments/:id/end` | `people.manage` | End current assignment (`endDate`, defaults today), keeps history |
| `DELETE /api/admin/organisation/assignments/:id` | `people.manage` | Remove a mistaken current assignment (audited); historical assignments cannot be deleted |
| `GET /api/admin/organisation/preview` | admin | Live working snapshot for CMS preview |
| `GET /api/admin/organisation/overview` | admin | Dashboard stats / version state / unpublished changes / pending review |
| `GET /api/admin/organisation/versions` | admin | Version list newest first (summary + stats) |
| `POST /api/admin/organisation/versions/draft` | `people.manage` | Create/refresh the open draft snapshot (change summary, title) |
| `POST /api/admin/organisation/versions/:id/submit` | `people.manage` | Refresh snapshot, move draft/changes_requested → submitted |
| `POST /api/admin/organisation/versions/:id/withdraw` | `people.manage` | submitted → draft (author withdraws) |
| `POST /api/admin/organisation/versions/:id/approve` | `content.publish` | submitted → published, archive previous published |
| `POST /api/admin/organisation/versions/:id/request-changes` | `content.publish` | submitted → changes_requested (comment required) |
| `DELETE /api/admin/organisation/versions/:id` | `people.manage` | Delete open draft only |
| `GET /api/admin/organisation/review-queue` | `content.publish` | Submitted versions for the Review tab |

Public route:
- `GET /api/structure` → latest published snapshot (existing URL preserved).

People route addition: `DELETE /api/admin/people/:id` refuses with `409` when
the person is referenced by a `PositionAssignment` (instead of a raw FK error).

## 5. Legacy data migration

Migration is additive and idempotent (`scripts/migrate-organisation.ts`, run with `npm run db:migrate-organisation`):
1. If new tables already contain positions/versions, stop (nothing to do).
2. Create three units: **Council** (`council`, kind `secretariat`? use
   `department`/`office` — set kind `office` for Council, `committee` for WDC,
   `secretariat` for Council Secretariat), **Women's Development Committee**,
   **Council Secretariat**, sorted 0..2.
3. For each legacy `org_units` row (sorted by parent chain):
   - Ensure a `Person` exists: match by `nameEn` case-insensitively; reuse the
     existing person (15 already exist); create a minimal person (`nameEn`,
     `nameDv`, `isActive: true`) for chart names that were not in `people`
     (photos not available for these).
   - Create an `OrganisationPosition` in the classified unit:
     title = legacy `roleEn`/`roleDv` (fallback to `nameEn`/`nameDv` if empty),
     `isLeadership` when title contains "President"/"Vice President"/
     "Secretary General", category leadership/management/officer by title
     heuristic, `reportsToPositionId` = position of the legacy parent row,
     `sortOrder` preserved; `code` = `LEGACY-<n>` to make reruns idempotent.
   - Create a current `PositionAssignment` for the matched/created person with
     start date from the person's current appointment when available, else the
     switch-over date (`2026-12-29`), type `permanent`, note "Migrated from
     legacy organisation chart".
4. Build the working snapshot and insert **published** `OrganisationVersion`
   v1 (title "Organisation structure", approved/published by "system
   migration", change summary "Initial structure migrated from the legacy
   organisation chart"). Archive none. This makes the public page show the
   migrated structure immediately.
5. Legacy `org_units`, `appointments` and all other tables are untouched.

Unit classification (per legacy node, using its role/title):
- contains `WDC` or `Women` → Women's Development Committee;
- else title matches `Council President`, `Council Member`, `Councilor`,
  `Vice President`, `President`, `Member` → Council;
- else → Council Secretariat.

The migration is run once against the existing database and documented in
`ORGANISATION_MODULE_IMPLEMENTATION.md` for production (`node
scripts/migrate-organisation.ts` after `prisma migrate deploy`).

## 6. Frontend

### Public page (`src/pages/StructurePage.tsx` + `src/components/OrganisationChart.tsx`)
- Reads `GET /api/structure` (published snapshot only).
- Header: title/subtitle (snapshot title when present / i18n defaults) and
  **Last updated** (published date, localized).
- View toggle: **Chart** / **List** (pill buttons, `aria-pressed`), responsive.
- **Leadership** section: cards for positions with `isLeadership` (or category
  `leadership`), circular photo (or monogram/placeholder), name, position title.
- **Department sections** per unit: unit name/description then position
  hierarchy built from `reportsToPositionId` (roots = positions without a
  parent in the same unit; reports-to across units displayed as connector hint
  "Reports to …"). Connectors drawn with CSS borders (`border-s` etc., mirrored
  automatically in RTL).
- **Vacant card:** dashed border, muted circular icon, "Vacant" label + position
  title, visually distinct from occupied cards.
- **List view:** flat rows grouped by unit with photo/initials, name/position,
  "Reports to" line, vacant badge.
- RTL: logical CSS utilities only; `dir="rtl"` on Dhivehi content; `useLang()`
  picks language. Mobile-first: single column, connectors remain readable;
  `print:` classes hide controls and avoid breaking cards.
- Empty state: existing `structure.empty` message when no published structure.

### CMS (`src/pages/admin/StructureManager.tsx` + `OrganisationChart.tsx` reuse)
- Organisation tab visible for `people.manage` or `content.publish`.
- Sub-tabs: **Dashboard**, **Structure**, **People**, **Preview**, **Versions**.
  - Dashboard: stat cards (units, positions, filled, vacant, people), published
    version/date, open draft, unpublished-changes indicator, pending review
    cards with Approve / Request changes (comment) for approvers, quick actions.
  - Structure: Tree / List toggle of working data; add/edit/delete units and
    positions (bilingual fields, unit parent, category, leadership flag,
    reports-to select with cycle-safe filtering, order, active); position cards
    show holder or **Vacant** state, assignment actions (Assign / Replace,
    End assignment, history list); assignment form (person, type, start date,
    notes). People list for select comes from existing `/api/admin/people`.
  - People: reuses the extracted existing `PeopleManager` (CRUD, appointments,
    photo upload/remove via existing endpoints).
  - Preview: renders `OrganisationChart` from `/api/admin/organisation/preview`
    with a "Preview — not published" banner.
  - Versions: draft creation with change summary; draft actions refresh /
    submit / discard; submitted actions withdraw (editors) / approve / request
    changes (approvers); published & archived versions read-only with snapshot
    summary; history display.
- Review tab (`Workflow.tsx`): also lists submitted organisation versions via
  `/api/admin/organisation/review-queue`, with approve/request-changes wired to
  the organisation endpoints so reviewers see everything in one place.
- Strings: reuse existing structure strings; add new keys for module UI labels
  (EN/DV dictionary) and small bilingual public labels.

## 7. Testing strategy

Extend `scripts/smoke.test.mjs` (fresh database) with tests covering:
- admin organisation CRUD permission gates (`people.manage` vs others);
- unit/position cycle rejection;
- assignment conflict (second current assignment requires replace, DB unique
  index), ending creates history and vacancy;
- draft → submit → approve lifecycle with permission checks (`content.publish`),
  request-changes path, published immutability (cannot edit/delete), archive of
  previous version on next publish;
- public `/api/structure` shows only published snapshot, never drafts/working
  edits or private fields, updates after a new publish;
- person with assignment cannot be deleted.

Plus existing tests (all modules) unchanged and passing; lint, typecheck and
production build.

## 8. File map

Backend: `prisma/schema.prisma`, `prisma/migrations/<ts>_organisation_module/`,
`server/organisation.ts`, `server/routes/admin.ts`, `server/routes/public.ts`,
`server/serialize.ts`, `scripts/migrate-organisation.ts`.
Frontend: `src/lib/types.ts`, `src/lib/api.ts`, `src/lib/strings.ts`,
`src/components/OrganisationChart.tsx`, `src/pages/StructurePage.tsx`,
`src/pages/admin/StructureManager.tsx`, `src/pages/admin/PeopleManager.tsx`
(extracted), `src/pages/admin/AdminPage.tsx`, `src/pages/admin/Workflow.tsx`.
Docs: this file plus `ORGANISATION_MODULE_AUDIT.md`,
`ORGANISATION_MODULE_IMPLEMENTATION.md`, `ORGANISATION_MODULE_TESTING.md`,
README updates.
