# Organisation Structure Module — Testing & Verification

Date: 2026-12-29

> **Upgrade note (2026-12-31):** the current suite has 16 tests, including
> position groups/post slots and establishment totals; see the Verification
> section of `ORGANISATION_MODULE_V3.md` for the latest results and local
> official-structure validation.

## 1. Automated checks

Run from the project root after implementing the module:

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed (client and server TypeScript) |
| `npm run lint` | 0 errors; 5 pre-existing warnings (unchanged from before this module) |
| `npm run build` | Passed (`vite build`, `dist/` generated including new CSS) |
| `npm test` | **10/10 tests passed** (`scripts/smoke.test.mjs`) |

The smoke test creates a temporary database, runs all migrations, seeds it,
starts the production-mode server and drops the temporary database afterwards.

### New smoke tests added

1. **`organisation structure: positions, vacancies, assignments and conflicts`**
   - Editor permission gate: a user without `people.manage` gets `403` when
     creating a unit.
   - Unit creation, three positions including a reporting chain
     (President ← Secretary ← Assistant).
   - Reporting cycle rejected: setting President to report to Assistant or to
     itself returns `400`.
   - Assign person to a vacant position → `201`, position shows the holder.
   - Conflicting active assignment: assigning a second person without replace
     returns `409`; with `replace: true` the previous assignment is ended on
     the new start date, kept in history, and the new person becomes current.
   - Ending an assignment makes the position vacant and retains both history
     rows.
   - Deleting historical assignment, a position with history, or a person with
     assignment history is refused (`409`).

2. **`organisation versions: draft, review, publish, immutability and public snapshot`**
   - Public `/api/structure` returns an empty version `0` before any publish.
   - Approver (content.publish, no people.manage) can read working data but
     cannot create positions (`403`).
   - Saving a draft produces version 1 with snapshot stats: vacant President
     (`holder: null`), filled Secretary (`holder.nameEn === 'Org Bob'`),
     reports-to link preserved, no email/notes in snapshot.
   - Draft is not exposed on the public endpoint.
   - Submit requires `people.manage` (`staff.secretary` → `403`).
   - Approve requires `content.publish` (`staff.secretary` → `403`);
     approver sees the version in `/admin/organisation/review-queue`.
   - Approved version becomes `published`; public snapshot shows version 1 with
     1 filled / 2 vacant positions and no private fields (`email`, `notes`,
     phone, biography).
   - Published version is immutable: delete → `409`, resubmit → `409`,
     re-approve → `409`.
   - Editing a working position after publish does not change the public
     snapshot; overview reports `hasUnpublishedChanges: true`.
   - Second version: draft → submit → request changes (empty comment `400`,
     with comment → `changes_requested`) → approving while not submitted `409`
     → refresh snapshot → resubmit → approve → public shows version 2.
   - Version 1 is `archived`, its stored snapshot still has the old title
     (published snapshots cannot be altered by later working edits).
   - Third draft can be discarded (`204`); archived version cannot be deleted
     (`409`).

3. **Existing tests (regression):** all previous tests still pass — public
   endpoints, admin session requirement, review workflow, private files /
   drafts, password change session invalidation, trusted origins, site branding
   colours/share image, translation settings, and per-body approvals.

### Test harness note

`after()` in `scripts/smoke.test.mjs` now retries plain `DROP DATABASE` until
the killed server's connections close. `DROP DATABASE ... WITH (FORCE)` is not
permitted for the unprivileged `gazette` role, which caused an intermittent
cleanup failure during development.

## 2. Migration verification (existing database)

Commands run against the local `gazzet` database:

```bash
npx prisma migrate deploy      # applied 20261229120000_organisation_module
npx prisma generate
npm run db:migrate-organisation
```

Migration output and database checks:

- Legacy `org_units`: 32 rows (unchanged).
- `organisation_units`: 3 (Council, Women's Development Committee, Council
  Secretariat).
- `organisation_positions`: 32; `position_assignments`: 32 current; 28
  reporting links restored; 0 vacant (legacy chart had a person on every node).
- `people`: 29 (15 existing matched by name + 14 created from chart names not
  previously in the directory).
- `organisation_versions`: 1 row, status `published`, version 1.

Running `npm run db:migrate-organisation` a second time prints "Organisation
structure already contains data; nothing to migrate." (idempotent).

## 3. Live API verification with migrated data

Started the local server against the migrated database and checked:

- `GET /api/structure`
  - `versionNumber: 1`
  - units: Council, Women's Development Committee, Council Secretariat
  - `stats: { units: 3, positions: 32, filled: 32, vacant: 0 }`
  - 18 positions carry a `photoUrl` from migrated people photos
  - 4 top-level roots; leadership includes Council President, Vice President,
    WDC President and Secretary General
  - JSON contains none of `email`, `phone`, `notes`, `biography`.
- After signing in as `council-admin`:
  - `GET /api/admin/organisation/overview` → same stats, 29 people, published
    version 1, no open draft, `hasUnpublishedChanges: false`.
  - `GET /api/admin/organisation/preview` → 32 positions, `isPreview: true`.
- `GET /` serves the SPA HTML; built `dist/assets/index-*.css` includes the new
  `.org-branch` connector rule.

Vacant-position rendering and all vacant/occupied card styling are exercised by
the temporary-database smoke test (2 vacant positions + 1 filled in the
published snapshot) and by code review of `OrganisationChart`; the local
dataset currently has no vacant positions because every legacy node had a
named person.

## 4. Manual verification checklist (for reviewers)

1. Start the app (`npm run dev` or `npm start`) and open `/#/structure`.
   Confirm leadership cards with circular photos/initials, department trees
   with connectors, last-updated date, Chart/List toggle, Print button, and
   correct layout after switching the site language to Dhivehi (RTL).
2. Open `/#/admin` → **Organisation chart**:
   - Dashboard stats and published version match the public chart.
   - Structure: switch Tree/List, edit a position, end an assignment
     (position shows Vacant), assign a new person (history retained), try to
     create a reporting cycle (server rejects).
   - People: existing people CRUD and photo upload still work.
   - Preview: shows working changes with the "not published" banner.
   - Versions: save draft → submit → as an approver (e.g. `council-admin`
     or a Council Approver account) approve/request changes; confirm the
     public page updates only after approval and shows only the newest
     published version.
3. Review tab: submitted organisation versions appear alongside other content
   with a collapsible chart preview and approve/request-changes actions.

## 5. Known limitations / not covered by automation

- No real browser/visual regression suite exists in the repository; layout and
  print styling were verified via built CSS and component implementation.
- Live translation/provider calls and real email/phone privacy were verified in
  earlier module work; organisation tests only use local temporary databases.
- Legacy `scripts/import-old-site.mjs` still writes to legacy `org_units`;
  adopting it on a fresh production database requires running
  `npm run db:migrate-organisation` afterwards (documented in README and the
  implementation report).
