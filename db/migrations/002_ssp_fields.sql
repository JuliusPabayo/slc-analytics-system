-- SSP SECTION and SSP ADVISER from the client's "Grade Deliberation Report" export.
-- In the export they are filled only on the student's SSP subject row ("-" everywhere else),
-- so they are stored once per student per term, on the enrollment.
ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS ssp_section TEXT;
ALTER TABLE enrollment ADD COLUMN IF NOT EXISTS ssp_adviser TEXT;

-- enrollment_current selects e.*, so it must be rebuilt to include the new columns
DROP VIEW IF EXISTS enrollment_current;
CREATE VIEW enrollment_current AS
  SELECT e.*, COALESCE(e.year_level, (SELECT y.year_level FROM year_level_supplement y WHERE y.enrollment_id = e.id ORDER BY y.id DESC LIMIT 1)) AS effective_year_level,
         (e.year_level IS NULL AND EXISTS (SELECT 1 FROM year_level_supplement y WHERE y.enrollment_id = e.id)) AS year_level_supplied
  FROM enrollment e;
