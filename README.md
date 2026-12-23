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

## Changing the database
`db/schema.sql` is the baseline. To change a table, **add a new numbered file** in `db/migrations/` (e.g. `002_add_x.sql`) and run
`npm run db:migrate`. Each migration runs once, in its own transaction, and is recorded in `schema_migrations`. Do not edit old migrations.

## Tests
- `npm test` runs the unit tests (CSV safety, rule validation, access scope, session secret, name clean-up).
- The integration tests run the paper's functional test cases (3, 4, 5, 6, 7, 8, 20) against a real database. They **wipe** the database
  they are given, so use a throwaway one:  `createdb slc_test` then `TEST_DATABASE_URL=postgres://user:pass@localhost:5432/slc_test npm test`
- `npm run typecheck` checks the TypeScript.

## Demo accounts (password `Passw0rd!` — change after first login)
| Account | Role | Scope |
|---|---|---|
| admin@phinma.local | System Administrator | system-wide (no student detail pages) |
| coo@phinma.local | COO | all campuses and colleges, read-only monitoring + missing-data |
| slc.cite@phinma.local, slc.cite2@phinma.local | SLC | COC + College of Information Technology Education (two SLCs share a campus) |
| slc.cma@phinma.local | SLC | COC + College of Management and Accountancy |

## What is implemented (maps to the paper's objectives)
1. **Import** (Admin): .xlsx only; header check; preview + error report before commit; duplicate / unmapped college-program / term mismatch / out-of-range checks; never overwrites grades; original file kept with SHA-256, uploader, status (Obj. 1–2).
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

