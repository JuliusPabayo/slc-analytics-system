/** Read-only database queries for concerns, deliberations, interventions and referrals. No UI, no writes. */
import { q, q1 } from "@/lib/db";
import type { User } from "@/lib/auth";

/** Campus/college limits for a list: an SLC is always limited to their own scope, others see everything. */
const own = (u: User) => [u.role === "SLC" ? u.campus_id : null, u.role === "SLC" ? u.college_id : null];

export function listConcerns(u: User, status?: string) {
  return q<any>(`SELECT c.id, c.title, c.target_type, c.status, c.period, c.created_at, cp.code campus, cl.name college, a.full_name by,
      (SELECT count(*)::int FROM intervention i WHERE i.concern_id=c.id) interventions, (SELECT count(*)::int FROM referral r WHERE r.concern_id=c.id) referrals
    FROM concern c JOIN campus cp ON cp.id=c.campus_id JOIN college cl ON cl.id=c.college_id LEFT JOIN app_user a ON a.id=c.created_by
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2) AND ($3::text IS NULL OR c.status=$3) ORDER BY c.id DESC`,
    [...own(u), status || null]);
}

export function listReferrals(u: User, f: { dest?: string; status?: string }) {
  return q<any>(`SELECT r.*, c.title, c.id cid, cp.code campus, cl.name college FROM referral r JOIN concern c ON c.id=r.concern_id
      JOIN campus cp ON cp.id=c.campus_id JOIN college cl ON cl.id=c.college_id
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2) AND ($3::text IS NULL OR r.destination=$3) AND ($4::text IS NULL OR r.status=$4) ORDER BY r.id DESC`,
    [...own(u), f.dest || null, f.status || null]);
}

/** Everything shown on one concern's page. Call loadConcern() first: this function does NOT check access. */
export async function concernDetail(c: { id: number; term_id: number; campus_id: number; student_id: number | null; course_id: number | null; teacher_id: number | null }) {
  const [target, deliberations, interventions, followUps, referrals, ssp] = await Promise.all([
    q1<any>(`SELECT (SELECT full_name FROM student WHERE id=$1) s, (SELECT student_no FROM student WHERE id=$1) sno,
      (SELECT code||' – '||title FROM course WHERE id=$2) c, (SELECT full_name FROM teacher WHERE id=$3) t`, [c.student_id, c.course_id, c.teacher_id]),
    q<any>("SELECT d.*, a.full_name by FROM deliberation d LEFT JOIN app_user a ON a.id=d.created_by WHERE concern_id=$1 ORDER BY meeting_date, id", [c.id]),
    q<any>("SELECT * FROM intervention WHERE concern_id=$1 ORDER BY id", [c.id]),
    q<any>("SELECT f.* FROM follow_up f JOIN intervention i ON i.id=f.intervention_id WHERE i.concern_id=$1 ORDER BY f.id", [c.id]),
    q<any>("SELECT * FROM referral WHERE concern_id=$1 ORDER BY id", [c.id]),
    // the student's SSP section and adviser for the concern's term, from the SIS export (null if not a student concern)
    c.student_id ? q1<any>("SELECT ssp_section section, ssp_adviser adviser FROM enrollment WHERE student_id=$1 AND term_id=$2 AND campus_id=$3", [c.student_id, c.term_id, c.campus_id]) : null,
  ]);
  const targetLabel = target?.s ? `${target.s} (${target.sno})` : target?.c ?? target?.t ?? "General";
  return { targetLabel, deliberations, interventions, followUps, referrals, ssp: ssp?.adviser || ssp?.section ? (ssp as { section: string | null; adviser: string | null }) : null };
}

export function concernsForStudent(studentId: number) {
  return q<any>("SELECT id,title,status,period FROM concern WHERE student_id=$1 ORDER BY id DESC", [studentId]);
}

/** Open / total concerns for a campus+college filter (null = all). */
export function concernCounts(campusId: number | null, collegeId: number | null) {
  return q1<any>(`SELECT count(*) FILTER (WHERE status<>'CLOSED')::int open, count(*) FILTER (WHERE status='CLOSED')::int closed, count(*)::int total
    FROM concern WHERE ($1::int IS NULL OR campus_id=$1) AND ($2::int IS NULL OR college_id=$2)`, [campusId, collegeId]);
}

export function recentConcerns(campusId: number | null, collegeId: number | null, limit = 5) {
  return q<any>(`SELECT id,title,status,target_type,created_at FROM concern WHERE ($1::int IS NULL OR campus_id=$1) AND ($2::int IS NULL OR college_id=$2)
    ORDER BY id DESC LIMIT $3`, [campusId, collegeId, limit]);
}

export function interventionCounts(campusId: number | null, collegeId: number | null) {
  return q1<any>(`SELECT count(*)::int total, count(*) FILTER (WHERE i.status='DONE')::int done FROM intervention i JOIN concern c ON c.id=i.concern_id
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2)`, [campusId, collegeId]);
}
