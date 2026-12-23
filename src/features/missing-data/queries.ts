/** Missing SIS values the COO may supply (currently: year level). Read-only. */
import { q } from "@/lib/db";

export const YEAR_LEVELS = [1, 2, 3, 4, 5];

/** Enrollments missing a year level in the SIS import AND not yet supplied by the COO. */
export const missingYearLevels = () => q<any>(`SELECT e.id, s.student_no, s.full_name, t.label term FROM enrollment e
    JOIN student s ON s.id=e.student_id JOIN academic_term t ON t.id=e.term_id
  WHERE e.year_level IS NULL AND NOT EXISTS (SELECT 1 FROM year_level_supplement y WHERE y.enrollment_id=e.id) ORDER BY s.full_name LIMIT 200`);

export const supplementHistory = () => q<any>(`SELECT y.id, y.year_level, y.reason, y.created_at, s.student_no, s.full_name, t.label term, u.email
  FROM year_level_supplement y JOIN enrollment e ON e.id=y.enrollment_id JOIN student s ON s.id=e.student_id
  JOIN academic_term t ON t.id=e.term_id JOIN app_user u ON u.id=y.created_by ORDER BY y.id DESC LIMIT 50`);
