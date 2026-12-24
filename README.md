# PHINMA SLC Learning Analytics & Deliberation System

Web-based system following the proposal (Next.js + TypeScript + PostgreSQL, 3-tier) and the revised team guide
(three roles: **COO, SLC, System Administrator**; Excel-only import; one grading period per import).

## Run it (Windows / Mac / Linux)
1. Install **Node.js 20+** and **PostgreSQL 14+**. Create an empty database:  `createdb slc_system`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a random `AUTH_SECRET` of **at least 32 characters**
   (the app refuses to start without it; `.env.example` shows a command that generates one).
3. Put the SIS sample files in `data_samples/` (`2526S2M.xlsx`, `Copy-of-1S2627-Collated-Summary.xlsx`).
   They contain real student data and are excluded from git: **never commit them**.
4. `npm install`
5. `npm run db:setup`  — creates the tables, applies `db/migrations/`, adds reference data and accounts, and **imports P1, P2 and P3**
   through the same validated import pipeline the Admin screen uses, plus the collated-summary benchmark.
   (`npm run db:reset` wipes and starts over.)
6. `npm run dev`  → http://localhost:3000   (for a production-style run: `npm run build && npm start`)

## Demo with dummy data (5 semesters)
- `npm run db:demo` writes five Excel files with **invented** people (`data_samples/DUMMY-*.xlsx`, SY 24-25 SEM I to SY 26-27 SEM I) and rebuilds a separate database, `slc_demo`, from them. Your normal database is not touched.
- `npm run dev:demo` runs the app on that database at http://localhost:3001. Accounts: admin, coo, slc.cite, slc.cma and slc.coed `@phinma.local`, same password as below.
- The numbers are random. Use them to show features, never as findings or as proof that a forecast works.

## Project structure
Code is grouped **by module** (the paper's objectives), and each module keeps reading, writing and UI apart:

```
src/
  app/                     pages only (routing): each page.tsx checks the role, loads data, and puts components together
  features/<module>/       one folder per module: auth, dashboard, results, concerns, outcomes, reports, compare,
                           missing-data, imports, users, rules, reference, audit
    queries.ts             READ: database queries only, no UI
    actions.ts             WRITE: "use server" actions; each one re-checks role + scope, validates, and writes the audit log
    components/            UI for this module; a component's own styles sit beside it as Name.module.css
  components/              shared UI used by several modules (Zone, Stat, DistBar, FilterBar, Alert, Chip, NoData …)
  lib/                     core engines and helpers: db, auth, audit, analytics (zones), importer, migrate, lookups, csv, format
  styles/tokens.css        design tokens: every colour, radius and zone colour (keep in sync with Figma)
  styles/base.css          shared element styles: tables, forms, buttons, chips, alerts, cards
```

**Rules for the team**
- A `page.tsx` has no SQL and no `"use server"` code. Put reads in `queries.ts` and writes in `actions.ts`.
- Every exported function in an `actions.ts` is a public endpoint: never trust its arguments; check the user (and the record's scope) inside it.
- Never write a colour in a component: use a variable from `styles/tokens.css`.
- Styles used by one component go in its `*.module.css`; only truly shared styles go in `base.css`.

## Changing the database
`db/schema.sql` is the baseline. To change a table, **add a new numbered file** in `db/migrations/` (e.g. `002_add_x.sql`) and run
`npm run db:migrate`. Each migration runs once, in its own transaction, and is recorded in `schema_migrations`. Do not edit old migrations.

## Tests
- `npm test` runs the unit tests (CSV safety, rule validation, access scope, session secret, name clean-up, outcome movement).
- The integration tests run the paper's functional test cases (3, 4, 5, 6, 7, 8, 20) against a real database. They **wipe** the database
  they are given, so use a throwaway one:  `createdb slc_test` then `TEST_DATABASE_URL=postgres://user:pass@localhost:5432/slc_test npm test`
- The client's export layout is locked by tests: `CLIENT_TEMPLATE` in `src/lib/importer.ts` lists its 24 columns, and an integration test
  imports a made-up file with exactly those headers. If PHINMA changes the export, these tests tell you what broke.
- `npm run typecheck` checks the TypeScript.

## Demo accounts (password `Passw0rd!` — change after first login)
| Account | Role | Scope |
|---|---|---|
| admin@phinma.local | System Administrator | system-wide (no student detail pages) |
| coo@phinma.local | COO | all campuses and colleges, read-only monitoring + missing-data |
| slc.cite@phinma.local, slc.cite2@phinma.local | SLC | COC + College of Information Technology Education (two SLCs share a campus) |
| slc.cma@phinma.local | SLC | COC + College of Management and Accountancy |

## What is implemented (maps to the paper's objectives)
1. **Import** (Admin: any campus, every college; SLC: own campus + college only): .xlsx only; header check; preview + error report before commit; duplicate / unmapped college-program / term mismatch / out-of-range checks; never overwrites grades; original file kept with SHA-256, uploader, status (Obj. 1–2).
2. **Rule engine**: configurable rule sets tied to an effective term, draft → approved, snapshots store the rule set used; "Verify" recomputes from grades and compares to the saved snapshot (Obj. 3, test cases 7–9, 20).
3. **Student / subject / teacher views** with counts and rates together; teacher results are alphabetical indicators, never ranked (Obj. 4).
4. **Concerns → deliberation → interventions → follow-ups → closure with outcome** (Obj. 5).
5. **Referrals** to ALC / SSP / KSH with restricted notes visible only to SLC and COO (Obj. 6).
6. **Reports**: periodic and semester tables, CSV export limited to the user's scope (Obj. 7).
7. **Outcome review**: movement P1→P3, intervention completion (Obj. 8).
8. **Access control** enforced server-side on every page, action and API (SLC locked to one campus + one college even if URL/query is changed) and **audit log** (Obj. 9).
9. **COO**: campus comparison (system results + benchmark workbook) and *missing data* (adds missing year levels with a required reason; stored beside the SIS value, which is never changed, so earlier snapshots still verify; grades are never edited).

## Assumptions to confirm with PHINMA (all configurable, none hard-coded as final)
- **Failure = period score below 60** (Admin → Zone rules → passing mark). Blank/0/"NA" = not graded; "INC"/"ABS" = incomplete. Both are excluded from the denominators and shown as "Not yet graded" on the dashboard.
  The SIS file also has `GRADE` and `REMARKS`, and they can disagree with the period score (e.g. P3 = 59.98 but GRADE 2.5 "Passed"): PHINMA must confirm which one defines failure, and whether a period score of 0 is "not graded" or a real 0.
- Student zone: 0 / 1 / 2+ failed subjects. Subject and teacher zone: ≤10% / ≤40% / >40% failed (teacher = failure rate over all their graded records, shown as an indicator).
- "Subject" = course code per college and year level. Campus is chosen at upload (the SIS file has no campus column); the seeded data is loaded as COC.
- Cells that were #REF!/#DIV/0! in the collated workbook are skipped, not copied.

## Not included (out of scope per the paper / guide)
Predictive scoring, direct SIS integration, CSV import, official grade corrections, e-mail notifications, teacher logins.

## Changes

### 24 December 2026 — SLCs can import for their own campus and college
- SLCs now have **Excel imports**. The server fixes their campus and college; the form cannot change it. The team guide of 30 November gave imports to the Admin only: **confirm this change with the project owner.**
- For an SLC, rows from other colleges are rejected, and so are students already recorded under another campus or college (otherwise an import could move a student into the SLC's view). This is checked again when the import is confirmed. Those rows must be imported by the Admin.
- An SLC sees only imports limited to their own campus and college, never Admin imports. The COO still cannot import.
- Zone snapshots for the same term, campus and period are now calculated one at a time, so imports confirmed together cannot miss each other's grades.
- Run `npm run db:migrate` (migration `003_slc_imports.sql`). Checked: all 49 tests, type check, production build, and an SLC upload in the browser.

### 24 December 2026 — SSP fields kept, client template locked by tests
- **SSP SECTION and SSP ADVISER are now imported** (they were dropped before). In the export they appear only on the student's SSP subject row, with "-" on the others, so they are stored once per student per term on the enrollment (migration `002_ssp_fields.sql`); "-" is stored as empty.
- The student page shows the SSP adviser and section; on a concern, SSP referrals show the student's SSP adviser for that term.
- New tests lock the client's 24-column "Grade Deliberation Report" layout: exact headers import with no errors, column order does not matter, and a renamed required column is refused.
- Checked: all 45 tests pass; the real P1–P3 file imports (847 of 1,797 students have an SSP adviser, matching the file); a database already at migration 001 upgrades cleanly; production build; student and concern pages loaded.

### 24 December 2026 — code split into modules
- Each page's database queries, save actions and markup moved out of `page.tsx` into `src/features/<module>/` (`queries.ts`, `actions.ts`, `components/`). Pages are now short and only put the pieces together. See **Project structure** above.
- The single `globals.css` was split into design tokens (`styles/tokens.css`), shared base styles (`styles/base.css`) and one `*.module.css` per component. Inline styles were removed (except bar widths, which come from data).
- Shared UI is one file per component in `src/components/` (replacing `components/ui.tsx`).
- Concern actions now also reject unknown status and destination values, and empty required fields, on the server.
- No change to what users see or can do. Checked with all 40 tests, a full import of the real P1–P3 file, the production build, every page loaded as SLC / COO / Admin, and real form submissions (including a tampered one, which was refused).

### 23 December 2026 — code review fixes
**Security**
- The app refuses to start without an `AUTH_SECRET` of at least 32 characters (there was a built-in fallback secret that would let anyone forge a login). `.env.example` added.
- SLC access checks now require **both** campus and college to match when raising a concern for a student, subject or teacher (an SLC could previously reach a same-college student at another campus).
- CSV exports neutralise text starting with `=`, `+`, `-` or `@` so it cannot run as a formula in Excel.
- `xlsx` upgraded to the patched 0.20.3 (SheetJS CDN build); Next.js moved to 14.2.35. **Still open:** Next.js has critical advisories that are only fixed in Next 16, which needs a separate upgrade.
- Real SIS exports in `data_samples/` are excluded from git.

**Correctness**
- Imports: a batch can no longer be committed twice (row lock); rows already saved by another import are marked **Skipped** instead of "Committed"; the grades, zone snapshot and audit entry are saved in one transaction.
- Missing data: year levels added by the COO are stored beside the SIS value (never over it), need a reason, and are listed with who added them. Old snapshots still pass "Verify" afterwards.
- College and program are recorded per term, so a student who shifts programs moves to the new college without rewriting earlier terms.
- Zone rule sets are validated in the form and by the database (e.g. Red must start above Yellow, passing mark 0–100).
- The student page uses the passing mark from the rule set in force instead of a fixed 60.
- The dashboard shows how many students are **not yet graded** for the period (previously they were missing from all totals).
- Teacher names are cleaned up on import (extra spaces, final dot). Two different teachers with the same name are still merged until the SIS export includes an employee number.

**Project**
- Database migrations (`db/migrations/`, `npm run db:migrate`).
- Automated tests (`npm test`): unit tests, plus integration tests for functional test cases 3–8 and 20 against a throwaway database.
- `npm run db:setup` reads the sample files from `data_samples/`.

**Decisions still needed from PHINMA:** what defines a fail (period score, GRADE or REMARKS), whether a score of 0 means "not graded", college vs department for SLC scope, which missing data the COO may add, and who approves rule sets.

