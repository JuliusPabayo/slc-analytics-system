/** Everything the dashboard shows, loaded in parallel. Scope is already applied in `f` (see getCtx). */
import type { User } from "@/lib/auth";
import { distribution, trend, studentRows, subjectRows, ungradedStudents, type Filter } from "@/lib/analytics";
import { concernCounts, recentConcerns } from "@/features/concerns/queries";

export async function dashboardData(u: User, f: Filter) {
  const isAdmin = u.role === "ADMIN"; // the Admin sees aggregates only, never student names
  const [students, subjects, teachers, ungraded, studentTrend, concerns, risk, redSubjects, recent] = await Promise.all([
    distribution("student", f), distribution("subject", f), distribution("teacher", f), ungradedStudents(f), trend("student", f),
    concernCounts(f.campusId, f.collegeId),
    isAdmin ? Promise.resolve([]) : studentRows(f, { zone: "RED", limit: 8 }),
    subjectRows(f, { zone: "RED" }).then((r) => r.slice(0, 8)),
    isAdmin ? Promise.resolve([]) : recentConcerns(f.campusId, f.collegeId),
  ]);
  return { students, subjects, teachers, ungraded, studentTrend, concerns, risk, redSubjects, recent };
}
export type DashboardData = Awaited<ReturnType<typeof dashboardData>>;
