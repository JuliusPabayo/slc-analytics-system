import { PoolClient } from "pg";
import { q, q1, tx } from "./db";

export const PERIODS = ["P1", "P2", "P3"] as const;

export async function ruleSetFor(termId: number, c?: PoolClient) {
  return q1<any>(`SELECT r.* FROM zone_rule_set r JOIN academic_term t ON t.id=r.effective_term_id
    WHERE r.status='APPROVED' AND t.sort_order <= (SELECT sort_order FROM academic_term WHERE id=$1)
    ORDER BY t.sort_order DESC, r.id DESC LIMIT 1`, [termId], c);
}

// Base set: graded rows for a term/campus/period (INCOMPLETE and ungraded rows are excluded from denominators).
// College and year level come from the term's enrollment (not the student's latest record) and the year level falls back to the
// COO's approved supplement only if it existed when the snapshot was taken ($9 = snapshot_run.supplement_max_id). This keeps
// every snapshot reproducible by "Verify" even after later imports or missing-data entries.
const BASE = `FROM (
    SELECT gr.student_id, o.id offering_id, o.course_id, o.teacher_id, gr.score,
      COALESCE(e.college_id, s.college_id) college_id,
      COALESCE(e.year_level, (SELECT y.year_level FROM year_level_supplement y WHERE y.enrollment_id=e.id AND y.id <= $9 ORDER BY y.id DESC LIMIT 1)) year_level
    FROM grade_record gr JOIN course_offering o ON o.id=gr.offering_id JOIN student s ON s.id=gr.student_id
    LEFT JOIN enrollment e ON e.student_id=s.id AND e.term_id=o.term_id AND e.campus_id=o.campus_id
    WHERE o.term_id=$1 AND o.campus_id=$2 AND gr.period=$3 AND gr.status='GRADED') b
  WHERE $5::numeric IS NOT NULL AND $6::numeric IS NOT NULL AND $7::numeric IS NOT NULL AND $8::numeric IS NOT NULL AND $9::bigint IS NOT NULL`;

// $4 passing mark, $5 yellow min, $6 red min, $7 green max %, $8 yellow max %, $9 supplement cut-off
const STUDENT_SQL = `SELECT b.student_id, b.college_id, b.year_level, count(*)::int graded_count,
  (count(*) FILTER (WHERE b.score < $4))::int failed_count,
  CASE WHEN count(*) FILTER (WHERE b.score < $4) >= $6 THEN 'RED' WHEN count(*) FILTER (WHERE b.score < $4) >= $5 THEN 'YELLOW' ELSE 'GREEN' END zone
  ${BASE} GROUP BY b.student_id, b.college_id, b.year_level`;
const ZONE_RATE = `CASE WHEN rate > $8 THEN 'RED' WHEN rate > $7 THEN 'YELLOW' ELSE 'GREEN' END`;
const SUBJECT_SQL = `SELECT course_id, college_id, year_level, graded_count, failed_count, rate fail_rate, ${ZONE_RATE} zone FROM (
  SELECT b.course_id, b.college_id, b.year_level, count(*)::int graded_count, (count(*) FILTER (WHERE b.score < $4))::int failed_count,
  round(100.0 * count(*) FILTER (WHERE b.score < $4) / count(*), 2) rate ${BASE} GROUP BY b.course_id, b.college_id, b.year_level) x`;
const TEACHER_SQL = `SELECT teacher_id, college_id, sections, graded_count, failed_count, rate fail_rate, ${ZONE_RATE} zone FROM (
  SELECT b.teacher_id, b.college_id, count(DISTINCT b.offering_id)::int sections, count(*)::int graded_count, (count(*) FILTER (WHERE b.score < $4))::int failed_count,
  round(100.0 * count(*) FILTER (WHERE b.score < $4) / count(*), 2) rate ${BASE} GROUP BY b.teacher_id, b.college_id) x`;

const ruleParams = (r: any) => [r.passing_mark, r.student_yellow_min, r.student_red_min, r.subject_green_max, r.subject_yellow_max];

/**
 * Compute and store a snapshot run for one term + campus + grading period using the rule set in force.
 * Pass `client` to run inside the caller's transaction (import commit, missing-data entry) so the action and its zones succeed or fail together.
 */
export async function runSnapshot(termId: number, campusId: number, period: string, userId: number | null, batchId: number | null = null, client?: PoolClient) {
  const body = async (c: PoolClient) => {
    // one snapshot at a time per term + campus + period: with several SLCs importing, a run must see the grades of the one before it
    await q("SELECT pg_advisory_xact_lock(hashtext($1))", [`snapshot|${termId}|${campusId}|${period}`], c);
    const rule = await ruleSetFor(termId, c);
    if (!rule) throw new Error("No approved zone rule set is in force for this term.");
    const sup = (await q1<any>("SELECT COALESCE(max(id),0)::bigint m FROM year_level_supplement", [], c))!.m;
    const run = (await q<any>("INSERT INTO snapshot_run(term_id,campus_id,period,rule_set_id,batch_id,created_by,supplement_max_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      [termId, campusId, period, rule.id, batchId, userId, sup], c))[0];
    const p = [termId, campusId, period, ...ruleParams(rule), sup];
    await q(`INSERT INTO student_zone_snapshot(run_id,student_id,college_id,year_level,graded_count,failed_count,zone)
      SELECT ${run.id}, student_id, college_id, year_level, graded_count, failed_count, zone FROM (${STUDENT_SQL}) x`, p, c);
    await q(`INSERT INTO subject_result_snapshot(run_id,course_id,college_id,year_level,graded_count,failed_count,fail_rate,zone)
      SELECT ${run.id}, course_id, college_id, year_level, graded_count, failed_count, fail_rate, zone FROM (${SUBJECT_SQL}) x`, p, c);
    await q(`INSERT INTO teacher_result_snapshot(run_id,teacher_id,college_id,sections,graded_count,failed_count,fail_rate,zone)
      SELECT ${run.id}, teacher_id, college_id, sections, graded_count, failed_count, fail_rate, zone FROM (${TEACHER_SQL}) x`, p, c);
    return run.id as number;
  };
  return client ? body(client) : tx(body);
}

/** Reproducibility check: recompute from grade records + the run's own rule set and compare with the stored snapshot. */
export async function verifySnapshot(runId: number) {
  const run = await q1<any>("SELECT * FROM snapshot_run WHERE id=$1", [runId]);
  if (!run) throw new Error(`Snapshot run #${runId} does not exist.`);
  const rule = await q1<any>("SELECT * FROM zone_rule_set WHERE id=$1", [run.rule_set_id]);
  const p = [run.term_id, run.campus_id, run.period, ...ruleParams(rule), run.supplement_max_id];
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
/**
 * Students who have records for the period but no graded subject yet (blank / 0 / INC). They are not in any zone,
 * so this count is shown beside Green / Yellow / Red to keep the totals honest.
 */
export async function ungradedStudents(f: Filter): Promise<number> {
  const r = await q1<any>(`SELECT count(DISTINCT gr.student_id)::int n
    FROM grade_record gr JOIN course_offering o ON o.id=gr.offering_id JOIN student s ON s.id=gr.student_id
    LEFT JOIN enrollment e ON e.student_id=s.id AND e.term_id=o.term_id AND e.campus_id=o.campus_id
    WHERE o.term_id=$1 AND gr.period=$2 AND ($3::int IS NULL OR o.campus_id=$3) AND ($4::int IS NULL OR COALESCE(e.college_id, s.college_id)=$4)
      AND NOT EXISTS (SELECT 1 FROM current_run r JOIN student_zone_snapshot z ON z.run_id=r.id
        WHERE r.term_id=o.term_id AND r.campus_id=o.campus_id AND r.period=gr.period AND z.student_id=gr.student_id)`,
    [f.termId, f.period, f.campusId, f.collegeId]);
  return r?.n ?? 0;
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
