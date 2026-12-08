import { PoolClient } from "pg";
import { q, q1, tx } from "./db";

export const PERIODS = ["P1", "P2", "P3"] as const;

export async function ruleSetFor(termId: number, c?: PoolClient) {
  return q1<any>(`SELECT r.* FROM zone_rule_set r JOIN academic_term t ON t.id=r.effective_term_id
    WHERE r.status='APPROVED' AND t.sort_order <= (SELECT sort_order FROM academic_term WHERE id=$1)
    ORDER BY t.sort_order DESC, r.id DESC LIMIT 1`, [termId], c);
}

// Base set: graded rows for a term/campus/period (INCOMPLETE and ungraded rows are excluded from denominators)
const BASE = `FROM grade_record gr JOIN course_offering o ON o.id=gr.offering_id JOIN student s ON s.id=gr.student_id
  LEFT JOIN enrollment e ON e.student_id=s.id AND e.term_id=o.term_id AND e.campus_id=o.campus_id
  WHERE o.term_id=$1 AND o.campus_id=$2 AND gr.period=$3 AND gr.status='GRADED'
  AND $5::numeric IS NOT NULL AND $6::numeric IS NOT NULL AND $7::numeric IS NOT NULL AND $8::numeric IS NOT NULL`;

// $4 passing mark, $5 yellow min, $6 red min, $7 green max %, $8 yellow max %
const STUDENT_SQL = `SELECT s.id student_id, s.college_id, e.year_level, count(*)::int graded_count,
  (count(*) FILTER (WHERE gr.score < $4))::int failed_count,
  CASE WHEN count(*) FILTER (WHERE gr.score < $4) >= $6 THEN 'RED' WHEN count(*) FILTER (WHERE gr.score < $4) >= $5 THEN 'YELLOW' ELSE 'GREEN' END zone
  ${BASE} GROUP BY s.id, s.college_id, e.year_level`;
const ZONE_RATE = `CASE WHEN rate > $8 THEN 'RED' WHEN rate > $7 THEN 'YELLOW' ELSE 'GREEN' END`;
const SUBJECT_SQL = `SELECT course_id, college_id, year_level, graded_count, failed_count, rate fail_rate, ${ZONE_RATE} zone FROM (
  SELECT o.course_id, s.college_id, e.year_level, count(*)::int graded_count, (count(*) FILTER (WHERE gr.score < $4))::int failed_count,
  round(100.0 * count(*) FILTER (WHERE gr.score < $4) / count(*), 2) rate ${BASE} GROUP BY o.course_id, s.college_id, e.year_level) x`;
const TEACHER_SQL = `SELECT teacher_id, college_id, sections, graded_count, failed_count, rate fail_rate, ${ZONE_RATE} zone FROM (
  SELECT o.teacher_id, s.college_id, count(DISTINCT o.id)::int sections, count(*)::int graded_count, (count(*) FILTER (WHERE gr.score < $4))::int failed_count,
  round(100.0 * count(*) FILTER (WHERE gr.score < $4) / count(*), 2) rate ${BASE} GROUP BY o.teacher_id, s.college_id) x`;

const ruleParams = (r: any) => [r.passing_mark, r.student_yellow_min, r.student_red_min, r.subject_green_max, r.subject_yellow_max];

/** Compute and store a snapshot run for one term + campus + grading period using the rule set in force. */
export async function runSnapshot(termId: number, campusId: number, period: string, userId: number | null, batchId: number | null = null) {
  return tx(async (c) => {
    const rule = await ruleSetFor(termId, c);
    if (!rule) throw new Error("No approved zone rule set is in force for this term.");
    const run = (await q<any>("INSERT INTO snapshot_run(term_id,campus_id,period,rule_set_id,batch_id,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
      [termId, campusId, period, rule.id, batchId, userId], c))[0];
    const p = [termId, campusId, period, ...ruleParams(rule)];
    await q(`INSERT INTO student_zone_snapshot(run_id,student_id,college_id,year_level,graded_count,failed_count,zone)
      SELECT ${run.id}, student_id, college_id, year_level, graded_count, failed_count, zone FROM (${STUDENT_SQL}) x`, p, c);
    await q(`INSERT INTO subject_result_snapshot(run_id,course_id,college_id,year_level,graded_count,failed_count,fail_rate,zone)
      SELECT ${run.id}, course_id, college_id, year_level, graded_count, failed_count, fail_rate, zone FROM (${SUBJECT_SQL}) x`, p, c);
    await q(`INSERT INTO teacher_result_snapshot(run_id,teacher_id,college_id,sections,graded_count,failed_count,fail_rate,zone)
      SELECT ${run.id}, teacher_id, college_id, sections, graded_count, failed_count, fail_rate, zone FROM (${TEACHER_SQL}) x`, p, c);
    return run.id as number;
  });
}

/** Reproducibility check: recompute from grade records + the run's own rule set and compare with the stored snapshot. */
export async function verifySnapshot(runId: number) {
  const run = await q1<any>("SELECT * FROM snapshot_run WHERE id=$1", [runId]);
  const rule = await q1<any>("SELECT * FROM zone_rule_set WHERE id=$1", [run.rule_set_id]);
  const p = [run.term_id, run.campus_id, run.period, ...ruleParams(rule)];
  const diff = async (stored: string, live: string) =>
    (await q1<any>(`SELECT count(*)::int n FROM ((${stored} EXCEPT ${live}) UNION ALL (${live} EXCEPT ${stored})) d`, p))!.n;
  const sS = `SELECT student_id, college_id, year_level, graded_count, failed_count, zone FROM student_zone_snapshot WHERE run_id=${runId}`;
  const sS2 = `SELECT course_id, college_id, year_level, graded_count, failed_count, fail_rate, zone FROM subject_result_snapshot WHERE run_id=${runId}`;
  const sT = `SELECT teacher_id, college_id, sections, graded_count, failed_count, fail_rate, zone FROM teacher_result_snapshot WHERE run_id=${runId}`;
  const mism = (await diff(sS, STUDENT_SQL)) + (await diff(sS2, SUBJECT_SQL)) + (await diff(sT, TEACHER_SQL));
  return { runId, mismatches: mism, ok: mism === 0 };
}

export type Filter = { termId: number; period: string; campusId: number | null; collegeId: number | null };
const where = (f: Filter, alias = "z") => ({
  sql: `JOIN current_run r ON r.id=${alias}.run_id WHERE r.term_id=$1 AND r.period=$2 AND ($3::int IS NULL OR r.campus_id=$3) AND ($4::int IS NULL OR ${alias}.college_id=$4)`,
  p: [f.termId, f.period, f.campusId, f.collegeId],
});
const TBL = { student: "student_zone_snapshot", subject: "subject_result_snapshot", teacher: "teacher_result_snapshot" } as const;

export type Dist = { green: number; yellow: number; red: number; total: number; graded: number; failed: number };
export async function distribution(level: keyof typeof TBL, f: Filter): Promise<Dist> {
  const w = where(f);
  const r = await q1<any>(`SELECT count(*) FILTER (WHERE zone='GREEN')::int green, count(*) FILTER (WHERE zone='YELLOW')::int yellow,
    count(*) FILTER (WHERE zone='RED')::int red, count(*)::int total, COALESCE(sum(graded_count),0)::int graded, COALESCE(sum(failed_count),0)::int failed
    FROM ${TBL[level]} z ${w.sql}`, w.p);
  return r;
}
export async function studentRows(f: Filter, opts: { zone?: string; search?: string; year?: string; limit?: number } = {}) {
  const w = where(f);
  return q<any>(`SELECT s.id, s.student_no, s.full_name, z.year_level, z.graded_count, z.failed_count, z.zone, c.name college
    FROM student_zone_snapshot z JOIN student s ON s.id=z.student_id LEFT JOIN college c ON c.id=z.college_id ${w.sql}
    AND ($5::text IS NULL OR z.zone=$5) AND ($6::text IS NULL OR s.full_name ILIKE '%'||$6||'%' OR s.student_no ILIKE '%'||$6||'%')
    AND ($7::int IS NULL OR z.year_level=$7)
    ORDER BY CASE z.zone WHEN 'RED' THEN 0 WHEN 'YELLOW' THEN 1 ELSE 2 END, z.failed_count DESC, s.full_name LIMIT $8`,
    [...w.p, opts.zone || null, opts.search || null, opts.year ? Number(opts.year) : null, opts.limit ?? 300]);
}
export async function subjectRows(f: Filter, opts: { zone?: string; year?: string } = {}) {
  const w = where(f);
  return q<any>(`SELECT z.course_id, c.code, c.title, z.year_level, cl.name college, z.graded_count, z.failed_count, z.fail_rate, z.zone
    FROM subject_result_snapshot z JOIN course c ON c.id=z.course_id LEFT JOIN college cl ON cl.id=z.college_id ${w.sql}
    AND ($5::text IS NULL OR z.zone=$5) AND ($6::int IS NULL OR z.year_level=$6) ORDER BY z.fail_rate DESC, c.code`,
    [...w.p, opts.zone || null, opts.year ? Number(opts.year) : null]);
}
export async function teacherRows(f: Filter, opts: { zone?: string } = {}) {
  const w = where(f);
  // alphabetical on purpose: teacher results are indicators for review, never a ranking
  return q<any>(`SELECT t.id teacher_id, t.full_name, cl.name college, z.sections, z.graded_count, z.failed_count, z.fail_rate, z.zone
    FROM teacher_result_snapshot z JOIN teacher t ON t.id=z.teacher_id LEFT JOIN college cl ON cl.id=z.college_id ${w.sql}
    AND ($5::text IS NULL OR z.zone=$5) ORDER BY t.full_name`, [...w.p, opts.zone || null]);
}
/** Student zone per period (P1..P3) – used for trends and outcome review. */
export async function studentMovement(f: Omit<Filter, "period">) {
  return q<any>(`SELECT s.id, s.student_no, s.full_name,
      max(CASE WHEN r.period='P1' THEN z.zone END) p1, max(CASE WHEN r.period='P2' THEN z.zone END) p2, max(CASE WHEN r.period='P3' THEN z.zone END) p3,
      max(CASE WHEN r.period='P1' THEN z.failed_count END) f1, max(CASE WHEN r.period='P2' THEN z.failed_count END) f2, max(CASE WHEN r.period='P3' THEN z.failed_count END) f3
    FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id JOIN student s ON s.id=z.student_id
    WHERE r.term_id=$1 AND ($2::int IS NULL OR r.campus_id=$2) AND ($3::int IS NULL OR z.college_id=$3) GROUP BY s.id ORDER BY s.full_name`,
    [f.termId, f.campusId, f.collegeId]);
}
export async function trend(level: keyof typeof TBL, f: Omit<Filter, "period">) {
  return q<any>(`SELECT r.period, count(*) FILTER (WHERE zone='GREEN')::int green, count(*) FILTER (WHERE zone='YELLOW')::int yellow,
    count(*) FILTER (WHERE zone='RED')::int red, count(*)::int total FROM ${TBL[level]} z JOIN current_run r ON r.id=z.run_id
    WHERE r.term_id=$1 AND ($2::int IS NULL OR r.campus_id=$2) AND ($3::int IS NULL OR z.college_id=$3) GROUP BY r.period ORDER BY r.period`,
    [f.termId, f.campusId, f.collegeId]);
}
/** Safe percentage (empty groups / zero denominators never produce NaN or errors). */
export const pct = (n: number, d: number) => (d > 0 ? Math.round((1000 * n) / d) / 10 : 0);
