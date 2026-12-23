import { redirect } from "next/navigation";
import { q1 } from "@/lib/db";
import { requireUser, User } from "@/lib/auth";
import { inScope } from "@/lib/ctx";

/** Loads a concern and enforces role + campus/college scope (guards direct URL / ID access). */
export async function loadConcern(id: number, u: User, write = false) {
  const c = await q1<any>("SELECT * FROM concern WHERE id=$1", [id]);
  if (!c || !inScope(u, c) || (write && u.role !== "SLC")) redirect("/concerns?denied=1");
  return c;
}
export const writer = () => requireUser(["SLC"]);
export const canSeeRestricted = (u: User) => u.role === "SLC" || u.role === "COO";

/*
 * Scope checks for the target of a concern. Every ID that arrives in a URL or form is checked against BOTH the SLC's
 * campus and college; `null` means "not found or not yours" (callers treat both the same, so nothing leaks).
 */
export async function studentForScope(u: User, studentId: number) {
  if (!Number.isInteger(studentId)) return null;
  const s = await q1<any>("SELECT id, full_name, student_no, campus_id, college_id FROM student WHERE id=$1", [studentId]);
  return s && inScope(u, s) ? s : null;
}
/** A subject is in scope when it has results for students of the SLC's college at the SLC's campus. */
export async function courseForScope(u: User, courseId: number) {
  if (!Number.isInteger(courseId)) return null;
  return q1<any>(`SELECT c.id, c.code, c.title FROM course c WHERE c.id=$1 AND ($2::int IS NULL OR EXISTS (
      SELECT 1 FROM subject_result_snapshot z JOIN snapshot_run r ON r.id=z.run_id WHERE z.course_id=c.id AND r.campus_id=$2 AND z.college_id=$3))`,
    [courseId, u.role === "SLC" ? u.campus_id : null, u.college_id]);
}
/** A teacher is in scope when they have results for students of the SLC's college at the SLC's campus. */
export async function teacherForScope(u: User, teacherId: number) {
  if (!Number.isInteger(teacherId)) return null;
  return q1<any>(`SELECT t.id, t.full_name FROM teacher t WHERE t.id=$1 AND ($2::int IS NULL OR EXISTS (
      SELECT 1 FROM teacher_result_snapshot z JOIN snapshot_run r ON r.id=z.run_id WHERE z.teacher_id=t.id AND r.campus_id=$2 AND z.college_id=$3))`,
    [teacherId, u.role === "SLC" ? u.campus_id : null, u.college_id]);
}
