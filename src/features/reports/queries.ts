/** Periodic and semester report data. Read-only; scope is already applied in `f`. */
import { q } from "@/lib/db";
import { trend, type Filter } from "@/lib/analytics";

const byYear = (table: "student_zone_snapshot" | "subject_result_snapshot", f: Filter) =>
  q<any>(`SELECT COALESCE(z.year_level::text,'Unspecified') yl, count(*)::int total, count(*) FILTER (WHERE zone='GREEN')::int g,
      count(*) FILTER (WHERE zone='YELLOW')::int y, count(*) FILTER (WHERE zone='RED')::int r
    FROM ${table} z JOIN current_run r ON r.id=z.run_id
    WHERE r.term_id=$1 AND r.period=$2 AND ($3::int IS NULL OR r.campus_id=$3) AND ($4::int IS NULL OR z.college_id=$4) GROUP BY 1 ORDER BY 1`,
    [f.termId, f.period, f.campusId, f.collegeId]);

export async function reportData(f: Filter) {
  const [students, subjects, semStudent, semSubject, semTeacher] = await Promise.all([
    byYear("student_zone_snapshot", f), byYear("subject_result_snapshot", f), trend("student", f), trend("subject", f), trend("teacher", f),
  ]);
  return { byYear: { students, subjects }, semester: { student: semStudent, subject: semSubject, teacher: semTeacher } };
}
export type ReportData = Awaited<ReturnType<typeof reportData>>;
