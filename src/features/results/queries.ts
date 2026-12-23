/** Read-only queries for one student's profile. Lists of students / subjects / teachers come from lib/analytics.ts. */
import { q, q1 } from "@/lib/db";
import { ruleSetFor } from "@/lib/analytics";

export function studentById(id: number) {
  return q1<any>(`SELECT s.*, c.name college, p.name program FROM student s LEFT JOIN college c ON c.id=s.college_id
    LEFT JOIN program p ON p.id=s.program_id WHERE s.id=$1`, [id]);
}

/** Grades, zones and passing mark for a student. Check access with inScope() BEFORE calling this. */
export async function studentProfile(id: number) {
  const enr = await q1<any>(`SELECT e.* FROM enrollment_current e JOIN academic_term t ON t.id=e.term_id WHERE e.student_id=$1 ORDER BY t.sort_order DESC LIMIT 1`, [id]);
  const rule = enr ? await ruleSetFor(enr.term_id) : undefined;
  const [grades, zones] = await Promise.all([
    q<any>(`SELECT c.code, c.title, o.section, t.full_name teacher,
        max(g.score) FILTER (WHERE g.period='P1') p1, max(g.score) FILTER (WHERE g.period='P2') p2, max(g.score) FILTER (WHERE g.period='P3') p3,
        max(g.final_grade) final_grade, max(g.remarks) remarks
      FROM grade_record g JOIN course_offering o ON o.id=g.offering_id JOIN course c ON c.id=o.course_id JOIN teacher t ON t.id=o.teacher_id
      WHERE g.student_id=$1 GROUP BY c.code, c.title, o.section, t.full_name ORDER BY c.code`, [id]),
    q<any>(`SELECT r.period, z.failed_count, z.graded_count, z.zone FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id
      WHERE z.student_id=$1 ORDER BY r.period`, [id]),
  ]);
  return { enrollment: enr, passMark: rule ? Number(rule.passing_mark) : null, grades, zones }; // pass mark from the rule set in force, never hard-coded
}
