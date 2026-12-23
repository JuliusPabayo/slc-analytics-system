-- PHINMA SLC Learning Analytics & Deliberation System : PostgreSQL schema
-- Source records (grade_record) are kept separate from derived results (*_snapshot).
-- This file is the BASELINE. Never edit a table here once a database exists: add a numbered file in db/migrations/
-- instead (applied in order by `npm run db:setup` / `npm run db:migrate`, tracked in schema_migrations).

CREATE TABLE IF NOT EXISTS campus (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS college (id SERIAL PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS program (id SERIAL PRIMARY KEY, college_id INT REFERENCES college(id), name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS academic_term (id SERIAL PRIMARY KEY, label TEXT UNIQUE NOT NULL, sort_order INT NOT NULL);

CREATE TABLE IF NOT EXISTS app_user (
  id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('COO','SLC','ADMIN')),
  campus_id INT REFERENCES campus(id), college_id INT REFERENCES college(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- an SLC has exactly one campus and one college/department; COO and ADMIN are not scoped
  CONSTRAINT slc_scope CHECK ((role <> 'SLC') OR (campus_id IS NOT NULL AND college_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS student (
  id SERIAL PRIMARY KEY, student_no TEXT UNIQUE NOT NULL, full_name TEXT NOT NULL, gender TEXT, admission_type TEXT,
  college_id INT REFERENCES college(id), program_id INT REFERENCES program(id), campus_id INT REFERENCES campus(id)
);
CREATE TABLE IF NOT EXISTS teacher (id SERIAL PRIMARY KEY, full_name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS course (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL, subject_type TEXT, units NUMERIC);
CREATE TABLE IF NOT EXISTS course_offering (
  id SERIAL PRIMARY KEY, term_id INT NOT NULL REFERENCES academic_term(id), campus_id INT NOT NULL REFERENCES campus(id),
  course_id INT NOT NULL REFERENCES course(id), section TEXT NOT NULL, teacher_id INT NOT NULL REFERENCES teacher(id),
  UNIQUE (term_id, campus_id, course_id, section, teacher_id)
);
CREATE TABLE IF NOT EXISTS enrollment (
  id SERIAL PRIMARY KEY, student_id INT NOT NULL REFERENCES student(id), term_id INT NOT NULL REFERENCES academic_term(id),
  campus_id INT NOT NULL REFERENCES campus(id), year_level INT, semester_code TEXT, enlistment_mode TEXT, modality TEXT,
  UNIQUE (student_id, term_id, campus_id)
);

-- Import pipeline (original file kept on disk; every row traceable)
CREATE TABLE IF NOT EXISTS import_batch (
  id SERIAL PRIMARY KEY, filename TEXT NOT NULL, file_hash TEXT NOT NULL, stored_path TEXT NOT NULL,
  uploaded_by INT REFERENCES app_user(id), term_id INT NOT NULL REFERENCES academic_term(id),
  campus_id INT NOT NULL REFERENCES campus(id), period TEXT NOT NULL CHECK (period IN ('P1','P2','P3')),
  status TEXT NOT NULL DEFAULT 'PREVIEW' CHECK (status IN ('PREVIEW','COMMITTED','CANCELLED','FAILED')),
  total_rows INT DEFAULT 0, valid_rows INT DEFAULT 0, rejected_rows INT DEFAULT 0, committed_rows INT DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), committed_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS import_row (
  id BIGSERIAL PRIMARY KEY, batch_id INT NOT NULL REFERENCES import_batch(id) ON DELETE CASCADE,
  row_number INT NOT NULL, status TEXT NOT NULL CHECK (status IN ('VALID','REJECTED','COMMITTED')), raw JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_import_row_batch ON import_row(batch_id, status);
CREATE TABLE IF NOT EXISTS import_row_issue (
  id BIGSERIAL PRIMARY KEY, batch_id INT NOT NULL REFERENCES import_batch(id) ON DELETE CASCADE,
  row_number INT, severity TEXT NOT NULL CHECK (severity IN ('ERROR','WARNING')), issue_type TEXT NOT NULL, message TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_issue_batch ON import_row_issue(batch_id);

-- Source grades: one row = one student, one offering, one grading period, one attempt (immutable SIS values)
CREATE TABLE IF NOT EXISTS grade_record (
  id BIGSERIAL PRIMARY KEY, student_id INT NOT NULL REFERENCES student(id), offering_id INT NOT NULL REFERENCES course_offering(id),
  period TEXT NOT NULL CHECK (period IN ('P1','P2','P3')), attempt_no INT NOT NULL DEFAULT 1,
  score NUMERIC, score_raw TEXT, status TEXT NOT NULL CHECK (status IN ('GRADED','UNGRADED','INCOMPLETE')),
  final_grade TEXT, remarks TEXT, batch_id INT NOT NULL REFERENCES import_batch(id), import_row_id BIGINT REFERENCES import_row(id),
  UNIQUE (student_id, offering_id, period, attempt_no)
);
CREATE INDEX IF NOT EXISTS ix_grade_offering ON grade_record(offering_id, period);

-- Configurable zone rules, tied to an effective term
CREATE TABLE IF NOT EXISTS zone_rule_set (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, effective_term_id INT NOT NULL REFERENCES academic_term(id),
  passing_mark NUMERIC NOT NULL DEFAULT 60, student_yellow_min INT NOT NULL DEFAULT 1, student_red_min INT NOT NULL DEFAULT 2,
  subject_green_max NUMERIC NOT NULL DEFAULT 10, subject_yellow_max NUMERIC NOT NULL DEFAULT 40,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','RETIRED')),
  notes TEXT, created_by INT REFERENCES app_user(id), approved_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Derived snapshots (reproducible from grade_record + rule set)
CREATE TABLE IF NOT EXISTS snapshot_run (
  id SERIAL PRIMARY KEY, term_id INT NOT NULL REFERENCES academic_term(id), campus_id INT NOT NULL REFERENCES campus(id),
  period TEXT NOT NULL, rule_set_id INT NOT NULL REFERENCES zone_rule_set(id), batch_id INT REFERENCES import_batch(id),
  created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS student_zone_snapshot (
  run_id INT NOT NULL REFERENCES snapshot_run(id) ON DELETE CASCADE, student_id INT NOT NULL REFERENCES student(id),
  college_id INT, year_level INT, graded_count INT NOT NULL, failed_count INT NOT NULL, zone TEXT NOT NULL,
  PRIMARY KEY (run_id, student_id)
);
CREATE TABLE IF NOT EXISTS subject_result_snapshot (
  id BIGSERIAL PRIMARY KEY, run_id INT NOT NULL REFERENCES snapshot_run(id) ON DELETE CASCADE, course_id INT NOT NULL REFERENCES course(id),
  college_id INT, year_level INT, graded_count INT NOT NULL, failed_count INT NOT NULL, fail_rate NUMERIC NOT NULL, zone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS teacher_result_snapshot (
  id BIGSERIAL PRIMARY KEY, run_id INT NOT NULL REFERENCES snapshot_run(id) ON DELETE CASCADE, teacher_id INT NOT NULL REFERENCES teacher(id),
  college_id INT, sections INT NOT NULL, graded_count INT NOT NULL, failed_count INT NOT NULL, fail_rate NUMERIC NOT NULL, zone TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_sz_run ON student_zone_snapshot(run_id);
CREATE INDEX IF NOT EXISTS ix_sub_run ON subject_result_snapshot(run_id);
CREATE INDEX IF NOT EXISTS ix_tr_run ON teacher_result_snapshot(run_id);
CREATE OR REPLACE VIEW current_run AS
  SELECT DISTINCT ON (term_id, campus_id, period) * FROM snapshot_run ORDER BY term_id, campus_id, period, id DESC;

-- Deliberation, intervention, referral
CREATE TABLE IF NOT EXISTS concern (
  id SERIAL PRIMARY KEY, term_id INT NOT NULL REFERENCES academic_term(id), campus_id INT NOT NULL REFERENCES campus(id),
  college_id INT NOT NULL REFERENCES college(id), period TEXT NOT NULL, target_type TEXT NOT NULL CHECK (target_type IN ('STUDENT','SUBJECT','TEACHER','GENERAL')),
  student_id INT REFERENCES student(id), course_id INT REFERENCES course(id), teacher_id INT REFERENCES teacher(id),
  title TEXT NOT NULL, description TEXT, status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','CLOSED')),
  created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), closed_at TIMESTAMPTZ, outcome TEXT
);
CREATE TABLE IF NOT EXISTS deliberation (
  id SERIAL PRIMARY KEY, concern_id INT NOT NULL REFERENCES concern(id) ON DELETE CASCADE, meeting_date DATE NOT NULL DEFAULT CURRENT_DATE,
  evidence TEXT, decision TEXT NOT NULL, created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS intervention (
  id SERIAL PRIMARY KEY, concern_id INT NOT NULL REFERENCES concern(id) ON DELETE CASCADE, kind TEXT NOT NULL, description TEXT NOT NULL,
  owner_name TEXT NOT NULL, due_date DATE, status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','ONGOING','DONE','CANCELLED')),
  created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS follow_up (
  id SERIAL PRIMARY KEY, intervention_id INT NOT NULL REFERENCES intervention(id) ON DELETE CASCADE, note TEXT NOT NULL,
  progress TEXT, next_step TEXT, created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS referral (
  id SERIAL PRIMARY KEY, concern_id INT NOT NULL REFERENCES concern(id) ON DELETE CASCADE,
  destination TEXT NOT NULL CHECK (destination IN ('ALC','SSP','KSH')), referral_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT','ACKNOWLEDGED','COMPLETED')),
  restricted_note TEXT, created_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_run (
  id SERIAL PRIMARY KEY, report_type TEXT NOT NULL, term_id INT REFERENCES academic_term(id), campus_id INT REFERENCES campus(id),
  college_id INT REFERENCES college(id), period TEXT, generated_by INT REFERENCES app_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY, user_id INT REFERENCES app_user(id), user_email TEXT, action TEXT NOT NULL, entity TEXT, entity_id TEXT,
  details JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Read-only benchmark from the collated summary workbook (cross-campus comparison)
CREATE TABLE IF NOT EXISTS benchmark_summary (
  id SERIAL PRIMARY KEY, source TEXT NOT NULL, level TEXT NOT NULL CHECK (level IN ('SUBJECT','STUDENT','TEACHER')),
  school TEXT NOT NULL, period TEXT NOT NULL, gz NUMERIC, yz NUMERIC, rz NUMERIC
);
