-- 001: fixes from the December 2026 code review. Safe to run on a database built from db/schema.sql.

-- (#4) rows that were valid at preview but already existed at commit time are marked SKIPPED, not COMMITTED
ALTER TABLE import_row DROP CONSTRAINT IF EXISTS import_row_status_check;
ALTER TABLE import_row ADD CONSTRAINT import_row_status_check CHECK (status IN ('VALID','REJECTED','COMMITTED','SKIPPED'));

-- (#7) rule sets must make sense; the same checks run in src/lib/rules.ts before saving
ALTER TABLE zone_rule_set DROP CONSTRAINT IF EXISTS zone_rule_set_values_check;
ALTER TABLE zone_rule_set ADD CONSTRAINT zone_rule_set_values_check CHECK (
  passing_mark > 0 AND passing_mark <= 100
  AND student_yellow_min >= 1 AND student_red_min > student_yellow_min
  AND subject_green_max >= 0 AND subject_yellow_max > subject_green_max AND subject_yellow_max < 100);

-- (#10) college and program are recorded per term on the enrollment, so a program shift does not rewrite history
ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS college_id INT REFERENCES college(id);
ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS program_id INT REFERENCES program(id);
UPDATE enrollment e SET college_id = s.college_id, program_id = s.program_id
  FROM student s WHERE s.id = e.student_id AND e.college_id IS NULL;

-- (#3) approved missing data added by the COO is kept beside the SIS value, never written over it
CREATE TABLE IF NOT EXISTS year_level_supplement (
  id BIGSERIAL PRIMARY KEY,
  enrollment_id INT NOT NULL REFERENCES enrollment(id),
  year_level INT NOT NULL CHECK (year_level BETWEEN 1 AND 5),
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  created_by INT NOT NULL REFERENCES app_user(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_yls_enrollment ON year_level_supplement(enrollment_id, id);

-- each snapshot remembers which supplements existed when it was calculated, so "Verify" can reproduce it later
ALTER TABLE snapshot_run ADD COLUMN IF NOT EXISTS supplement_max_id BIGINT NOT NULL DEFAULT 0;

-- current effective enrollment values for display (SIS value first, then the latest approved supplement)
CREATE OR REPLACE VIEW enrollment_current AS
  SELECT e.*, COALESCE(e.year_level, (SELECT y.year_level FROM year_level_supplement y WHERE y.enrollment_id = e.id ORDER BY y.id DESC LIMIT 1)) AS effective_year_level,
         (e.year_level IS NULL AND EXISTS (SELECT 1 FROM year_level_supplement y WHERE y.enrollment_id = e.id)) AS year_level_supplied
  FROM enrollment e;

-- indexes for the snapshot queries and scope checks
CREATE INDEX IF NOT EXISTS ix_offering_term_campus ON course_offering(term_id, campus_id);
CREATE INDEX IF NOT EXISTS ix_grade_student ON grade_record(student_id);
CREATE INDEX IF NOT EXISTS ix_sub_course ON subject_result_snapshot(course_id);
CREATE INDEX IF NOT EXISTS ix_tr_teacher ON teacher_result_snapshot(teacher_id);
