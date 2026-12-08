import { q, q1 } from "./db";
import { scope, User } from "./auth";
import { PERIODS } from "./analytics";

/** Resolves term / period / campus / college filters for a page; SLC scope is always forced server-side. */
export async function getCtx(u: User, sp: Record<string, string | undefined>) {
  const terms = await q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC");
  const withData = await q<any>("SELECT DISTINCT term_id FROM snapshot_run");
  const term = terms.find((t) => String(t.id) === sp.term) ?? terms.find((t) => withData.some((w) => w.term_id === t.id)) ?? terms[0];
  const period = (PERIODS as readonly string[]).includes(sp.period ?? "") ? (sp.period as string) : "P3";
  const campuses = await q<any>("SELECT * FROM campus ORDER BY code");
  const colleges = await q<any>("SELECT * FROM college ORDER BY name");
  const s = scope(u, sp.campus, sp.college);
  const campus = campuses.find((c) => c.id === s.campusId);
  const college = colleges.find((c) => c.id === s.collegeId);
  const f = { termId: term?.id as number, period, campusId: s.campusId, collegeId: s.collegeId };
  return { terms, term, period, campuses, colleges, campus, college, f, sp };
}
export type Ctx = Awaited<ReturnType<typeof getCtx>>;

/** True when the given record is inside the user's allowed scope (used for direct URL / ID access). */
export function inScope(u: User, rec: { campus_id?: number | null; college_id?: number | null }) {
  if (u.role !== "SLC") return true;
  return rec.campus_id === u.campus_id && rec.college_id === u.college_id;
}
export async function studentScope(studentId: number) {
  return q1<any>(`SELECT s.*, e.campus_id AS enr_campus FROM student s LEFT JOIN enrollment e ON e.student_id=s.id WHERE s.id=$1 ORDER BY e.term_id DESC LIMIT 1`, [studentId]);
}
