/** Cross-campus comparison (COO only): system results per campus and the read-only benchmark workbook. */
import { q } from "@/lib/db";

export const BENCHMARK_LEVELS = ["STUDENT", "SUBJECT", "TEACHER"] as const;
export type BenchmarkLevel = (typeof BENCHMARK_LEVELS)[number];
export const toLevel = (v?: string): BenchmarkLevel => ((BENCHMARK_LEVELS as readonly string[]).includes(v ?? "") ? (v as BenchmarkLevel) : "STUDENT");

export async function campusComparison(termId: number | undefined) {
  const [students, subjects] = await Promise.all([
    q<any>(`SELECT cp.code campus, r.period, count(*)::int total, count(*) FILTER (WHERE zone='GREEN')::int g, count(*) FILTER (WHERE zone='YELLOW')::int y,
        count(*) FILTER (WHERE zone='RED')::int r
      FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id JOIN campus cp ON cp.id=r.campus_id WHERE r.term_id=$1 GROUP BY 1,2 ORDER BY 1,2`, [termId]),
    q<any>(`SELECT cp.code campus, r.period, count(*)::int total, count(*) FILTER (WHERE zone='RED')::int r
      FROM subject_result_snapshot z JOIN current_run r ON r.id=z.run_id JOIN campus cp ON cp.id=r.campus_id WHERE r.term_id=$1 GROUP BY 1,2`, [termId]),
  ]);
  return students.map((s) => ({ ...s, subjects: subjects.find((x) => x.campus === s.campus && x.period === s.period) }));
}

export const benchmark = (level: BenchmarkLevel) => q<any>("SELECT * FROM benchmark_summary WHERE level=$1 ORDER BY school, period", [level]);
