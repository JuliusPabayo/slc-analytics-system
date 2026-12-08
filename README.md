# PHINMA SLC Learning Analytics & Deliberation System

Web-based system following the proposal (Next.js + TypeScript + PostgreSQL, 3-tier) and the revised team guide
(three roles: **COO, SLC, System Administrator**; Excel-only import; one grading period per import).

## Run it (Windows / Mac / Linux)
1. Install **Node.js 20+** and **PostgreSQL 14+**. Create an empty database:  `createdb slc_system`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` (user/password) and a long random `AUTH_SECRET`.
3. `npm install`
4. `npm run db:setup`  — creates tables, reference data, accounts, and **imports your real `2526S2M.xlsx` (P1, P2, P3)**
   through the same validated import pipeline the Admin screen uses, plus the collated-summary benchmark.
   (`npm run db:reset` wipes and starts over.)
5. `npm run dev`  → http://localhost:3000   (for a production-style run: `npm run build && npm start`)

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
9. **COO**: campus comparison (system results + benchmark workbook) and *missing data* (fills missing year levels; grades are never edited).

## Assumptions to confirm with PHINMA (all configurable, none hard-coded as final)
- **Failure = period score below 60** (Admin → Zone rules → passing mark). Blank/0/"NA" = not graded; "INC"/"ABS" = incomplete. Both are excluded from the denominators.
- Student zone: 0 / 1 / 2+ failed subjects. Subject and teacher zone: ≤10% / ≤40% / >40% failed (teacher = failure rate over all their graded records, shown as an indicator).
- "Subject" = course code per college and year level. Campus is chosen at upload (the SIS file has no campus column); the seeded data is loaded as COC.
- Cells that were #REF!/#DIV/0! in the collated workbook are skipped, not copied.

## Not included (out of scope per the paper / guide)
Predictive scoring, direct SIS integration, CSV import, official grade corrections, e-mail notifications, teacher logins.
