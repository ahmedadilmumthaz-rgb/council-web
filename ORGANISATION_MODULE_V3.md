# Organisation Structure Module v3 — Position Groups, Post Slots and the Endorsed Nellaidhoo Structure

Date: 2026-12-31

This document describes the upgrade of the organisation module from single
`OrganisationPosition` records to **position groups with individual post slots**,
and the controlled configuration of the endorsed Nellaidhoo Council structure.
It builds on `ORGANISATION_MODULE_ARCHITECTURE.md`, `ORGANISATION_MODULE_IMPLEMENTATION.md`
and `ORGANISATION_MODULE_TESTING.md`.

## 1. Endorsed structure loaded

The endorsed configuration is defined in `scripts/configure-official-organisation.ts`
and is applied only after an explicit dry-run review and `--apply`.

### Units (hierarchy)

```
Thiladhunmathee Dhekunuburi Nellaidhoo Council (root)
├── Council Members (governance branch, lateral)
├── Women Development Committee (committee branch, lateral)
└── Secretary General (administrative leadership)
    ├── Corporate Affairs Unit (corporate unit)
    └── Economic, Social and Municipal Services Section (section)
        ├── Municipal Service & Infrastructure Management Unit (sub-unit)
        └── Economic & Social Development Unit (sub-unit)
```

Council Members and Women Development Committee are separate lateral
governance/committee branches under the root; they are **not** staff reporting to
the Secretary General. Each branch contains its own governance position group
(`Council Members` ×5 and `Women Development Committee Members` ×5) with
employment type `elected`, category `governance`, and no reporting group.

### Position groups and quantities

| Unit | Position group | Approved posts | Grade / scale | Employment type | Reports to |
| --- | --- | ---: | --- | --- | --- |
| Council Members | Council Members | 5 | — | Elected | — (lateral governance) |
| Women Development Committee | Women Development Committee Members | 5 | — | Elected | — (lateral committee) |
| Secretary General | Secretary General | 1 | — | Permanent | — (administrative head) |
| Corporate Affairs Unit | Assistant Council Executive (unit head) | 1 | MS3 | Permanent | Secretary General |
| Corporate Affairs Unit | Finance Officer | 2 | MS2/MS1 | Permanent | Assistant Council Executive |
| Corporate Affairs Unit | Computer Technician | 1 | MS2/MS1 | Permanent | Assistant Council Executive |
| Corporate Affairs Unit | Assistant Council Officer to Senior Council Officer | 3 | GS3 to MS2 | Permanent | Assistant Council Executive |
| Corporate Affairs Unit | Legal Officer | 1 | CS9-2 | Permanent | Assistant Council Executive |
| Corporate Affairs Unit | Council Assistant | 2 | SS1 | Permanent | Assistant Council Executive |
| Economic, Social and Municipal Services Section | Council Executive (section head) | 1 | EX1 | Permanent | Secretary General |
| Municipal Service & Infrastructure Management Unit | A. Council Executive (unit head) | 1 | MS3 | Permanent | Council Executive (section head) |
| Municipal Service & Infrastructure Management Unit | Assistant Council Officer to Senior Council Officer | 2 | GS3 to MS2 | Permanent | A. Council Executive |
| Municipal Service & Infrastructure Management Unit | Council Assistant (Municipal) | 4 | SS1 | Contract (wage/contract) | A. Council Executive |
| Municipal Service & Infrastructure Management Unit | Council Assistant (Miskithu) | 5 | SS1 | Permanent | A. Council Executive |
| Municipal Service & Infrastructure Management Unit | Council Assistant (Waste) | 5 | SS1 | Permanent | A. Council Executive |
| Municipal Service & Infrastructure Management Unit | Driver | 1 | SS2 | Permanent | A. Council Executive |
| Economic & Social Development Unit | A. Council Executive (unit head) | 1 | MS3 | Permanent | Council Executive (section head) |
| Economic & Social Development Unit | Assistant Council Officer to Senior Council Officer | 2 | GS3 to MS2 | Permanent | A. Council Executive |
| Economic & Social Development Unit | Preschool Teacher | 2 | GS3/GS4 | Wage | A. Council Executive |
| Economic & Social Development Unit | Council Assistant (Preschool) | 1 | SS1 | Wage | A. Council Executive |
| Economic & Social Development Unit | Sports Counselor | 1 | GS3 | Permanent | A. Council Executive |

### Counts

- **Approved establishment posts: 45**
  - Governance / WDC: **10** (Council Members 5 + WDC Members 5)
  - Administrative: **35**
    - Corporate Affairs Unit: **10**
    - Municipal Service & Infrastructure Management Unit: **18**
    - Economic & Social Development Unit: **7**
- **Leadership roles outside the supplied establishment count: 2** (Secretary
  General and the Section-head Council Executive EX1). They are real position
  groups with one post slot each, so their vacancy/occupancy is tracked and
  displayed, but they are flagged `counts_in_establishment = false` so the total
  matches the supplied count of 45. The flag is editable in the CMS (`Counts
  toward the approved establishment total`); turning it on would report 47
  approved posts.
- **Total post slots created: 47** (45 establishment + 2 leadership roles).
  Every slot is an individual record with a unique reference
  (`<group-code>-01`, `-02`, …) and can be assigned or left vacant separately.

## 2. Data model changes

Migration: `prisma/migrations/20261231120000_organisation_position_groups/migration.sql`

### New table: `organisation_position_groups`

- `unit_id` → `organisation_units` (Restrict)
- `code` unique, nullable
- bilingual `title_en`/`title_dv`, `description_en`/`description_dv`
- `category`: `governance | leadership | management | officer | support`
- `is_leadership`
- `counts_in_establishment` (default true) — excluded leadership roles still have
  slots and vacancies but do not count in the 45-post establishment totals
- `grade_range` (e.g. `MS2/MS1`, `GS3 to MS2`, `CS9-2`)
- `employment_type` (default for new slots): `permanent | contract | wage | elected | appointed | volunteer | other`
- `reports_to_group_id` (self-reference, Restrict) — reporting relationship at
  group level, cycle-checked by the API
- `effective_from`, `effective_to` (optional dates)
- `sort_order`, `is_active`, timestamps

### `organisation_positions` becomes the individual post slot table

Added columns:

- `group_id` → `organisation_position_groups` (NOT NULL after backfill)
- `post_number` (unique per group; `(group_id, post_number)` unique index)
- `grade` (optional individual slot grade, overrides/augments the group range)
- `employment_type` (slot-level employment arrangement)
- `effective_from`, `effective_to` (optional dates)

Existing columns `code`, `title_*`, `description_*`, `category`,
`is_leadership`, `reports_to_position_id`, `sort_order`, `is_active` are kept
and synchronised from the group for compatibility with legacy clients and
exports. Existing assignments continue to point at the same slot ids.

### Assignment rules (unchanged and extended)

- Partial unique index `position_assignments_one_current_per_position` still
  guarantees at most one current holder per **individual post slot**.
- A person may hold several different posts concurrently.
- Ending/replacing an assignment preserves history; slots/groups with assignment
  history are deactivated instead of deleted.
- `assignment_type` now also accepts `elected` and `appointed` for governance /
  committee and appointed roles.

## 3. Preservation and migration behaviour

- The SQL migration never deletes existing positions. Each existing position
  becomes a one-slot position group (group id reuses the position id), so old
  reporting links and assignment history remain valid. Existing published
  version snapshots remain readable: schema-1 snapshots are converted into
  groups on read, and totals are recomputed consistently.
- The existing legacy importer `scripts/migrate-organisation.ts` was updated to
  create groups + slots for legacy chart entries.
- `scripts/configure-official-organisation.ts`:
  - dry run by default (`npm run db:configure-organisation`), prints current
    record counts and the complete planned hierarchy;
  - refuses to apply if the official root (`COUNCIL-ROOT`) already exists;
  - with `--apply` it deactivates (never deletes) all current active units,
    groups and slots, preserving their assignment history, and creates the
    official 8 units, 21 groups and 47 slots as **working** records;
  - does not create or publish a version. The administrator reviews the
    working structure and Preview in the CMS, saves a draft, submits it, and a
    reviewer approves/publishes it. The public site continues to show the
    previous published version until then.
- Existing data was verified preserved after applying locally: 3 legacy units,
  32 groups, 32 posts and 32 assignment histories are kept as inactive records.

## 4. CMS functionality

**Organisation chart → Dashboard**
- Approved posts, occupied, vacant, vacancy rate, leadership roles, units.
- Automatic breakdowns: posts by unit (with occupied/vacant), by grade, by
  employment type.
- Published version, working draft and pending review cards; approve or request
  changes from the dashboard; preview/versions navigation.

**Organisation chart → Structure**
- Units: create/edit/delete; root, governance, committee, secretariat,
  corporate, section, unit/department/office types; parent selection with
  cycle checks; sort order; active flag. Inactive/archived units remain visible
  under a collapsible "Inactive / archived units" section with preserved group
  summaries.
- Position groups: create/edit/delete with unit, bilingual title/description,
  group code, category, grade range, employment type, approved quantity,
  reporting group (cycle-checked), effective dates, sort order, leadership flag,
  counts-in-establishment flag, active flag.
- Approved quantity: raising creates new individual post slots; lowering removes
  empty slots or deactivates history-bearing ones, and is blocked while any
  post being removed still has a current holder.
- Individual post slots: per-group list with reference, post number, grade,
  employment type, effective dates and status (occupied/vacant/inactive). Add
  post, edit post, assign/replace holder, end assignment, view history, delete
  empty post. Duplicate post references are rejected (409).
- Assignment form supports permanent, acting, interim, elected and appointed
  membership/assignment types; people with photos come from the People tab.
- Preview tab renders the same public chart component using the working
  structure; Versions & publishing handles draft → submit → approve/request
  changes → publish with immutable snapshots.

## 5. Public organisation chart

`/#/structure` renders only the latest published snapshot:

- Summary chips: approved establishment posts, occupied, vacant, vacancy rate,
  leadership roles; line showing governance/WDC vs administrative split.
- Collapsible hierarchy: root (muted pink) → lateral governance/committee
  branches and administrative leadership → Corporate Affairs Unit (muted gold)
  and Economic, Social and Municipal Services Section (muted green) → the two
  subordinate units (light gold). Every card includes accessible text labels for
  its kind and vacancy state, so colour is never the only cue.
- Position groups show approved quantity, grade range, employment type, occupied
  and vacant counts, reporting line, and leadership/outside-establishment
  badges where relevant.
- Expanding a group reveals individual post cards: occupied posts show photo,
  name, assignment badge and grade/employment/reference; vacant posts use a
  neutral dashed user icon, amber styling and a clear **VACANT** label.
- Governance branches show "View members and vacancies"; subordinate units are
  initially collapsed except the main lineage; Expand all / Collapse all
  controls are provided.
- Alternative **Directory** view lists every unit, group and individual post in
  a flat accessible layout for citizens who find the collapsible chart harder
  to navigate.
- Print button and last-updated date remain.

## 6. Verification

- `npm run typecheck`, `npm run lint` (0 errors), `npm run build` passed.
- `npm test`: **16/16 passed**, including a new smoke test for groups, approved
  quantities, slot references, grades, effective dates, leadership exclusion,
  assignment history preservation on quantity reduction and group deletion
  guards. Existing organisation/version smoke tests and backup/restore (which
  automatically includes the new table) continue to pass.
- Local database validation after `npm run db:configure-organisation -- --apply`
  and publishing version 2 through the API workflow:
  - 8 units with the exact parent hierarchy (3 branches under root, Corporate
    and Section under Secretary General, Municipal and ESD under Section).
  - 21 groups and 47 unique post slots across the 21 group quantities listed
    above; no duplicate references.
  - 45 approved establishment posts, 10 governance/WDC, 35 administrative;
    unit totals 5 / 5 / 10 / 18 / 7; 2 leadership roles outside the count.
  - Reporting relationships verified for unit heads, subordinate groups and
    lateral governance/committee groups.
  - Legacy 32 positions/groups/assignments preserved as inactive historical
    records; version 1 archived and version 2 published.
