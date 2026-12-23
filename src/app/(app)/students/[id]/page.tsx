import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";
import { Zone, qs } from "@/components/ui";
import { inScope } from "@/lib/ctx";
import { ruleSetFor } from "@/lib/analytics";

export default async function StudentPage({ params }: { params: { id: string } }) {
  const u = await requireUser(["SLC", "COO"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const s = await q1<any>(`SELECT s.*, c.name college, p.name program FROM student s LEFT JOIN college c ON c.id=s.college_id LEFT JOIN program p ON p.id=s.program_id WHERE s.id=$1`, [id]);
  if (!s) notFound();
  if (!inScope(u, s)) redirect("/students?denied=1");
  const enr = await q1<any>(`SELECT e.* FROM enrollment_current e JOIN academic_term t ON t.id=e.term_id WHERE e.student_id=$1 ORDER BY t.sort_order DESC LIMIT 1`, [id]);
  const rule = enr ? await ruleSetFor(enr.term_id) : undefined;
  const passMark = rule ? Number(rule.passing_mark) : null; // from the rule set in force, never hard-coded
  await audit(u, "VIEW_STUDENT", "student", id);
  const grades = await q<any>(`SELECT c.code, c.title, o.section, t.full_name teacher,
      max(g.score) FILTER (WHERE g.period='P1') p1, max(g.score) FILTER (WHERE g.period='P2') p2, max(g.score) FILTER (WHERE g.period='P3') p3,
      max(g.final_grade) final_grade, max(g.remarks) remarks
    FROM grade_record g JOIN course_offering o ON o.id=g.offering_id JOIN course c ON c.id=o.course_id JOIN teacher t ON t.id=o.teacher_id
    WHERE g.student_id=$1 GROUP BY c.code, c.title, o.section, t.full_name ORDER BY c.code`, [id]);
  const zones = await q<any>(`SELECT r.period, z.failed_count, z.graded_count, z.zone FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id WHERE z.student_id=$1 ORDER BY r.period`, [id]);
  const concerns = await q<any>("SELECT id,title,status,period FROM concern WHERE student_id=$1 ORDER BY id DESC", [id]);
  const pass = (n: any) => n !== null && passMark !== null && Number(n) < passMark;
  const cell = (n: any) => (n === null ? <span className="muted">—</span> : <span className={pass(n) ? "failtxt" : ""}>{Number(n).toFixed(2)}</span>);
  return (<>
    <p><Link href="/students">← Students</Link></p>
    <h1>{s.full_name}</h1>
    <p className="muted">{s.student_no} · {s.college} · {s.program} · Year {enr?.effective_year_level ?? "—"}{enr?.year_level_supplied ? " (added by COO)" : ""} · {s.gender} · {s.admission_type}</p>
    <div className="stats">{zones.map((z) => <div key={z.period} className="stat"><div className="stat-l">{z.period}</div><div><Zone z={z.zone} /></div><div className="stat-s">{z.failed_count} failed of {z.graded_count}</div></div>)}</div>
    {u.role === "SLC" && <p><Link className="btn primary" href={`/concerns/new${qs({ type: "STUDENT", student: id })}`}>Raise concern for this student</Link></p>}
    <div className="card tablewrap"><h3>Grades by subject (scores below the passing mark{passMark !== null ? ` of ${passMark}` : ""} are marked)</h3>
      <table><thead><tr><th>Code</th><th>Subject</th><th>Section</th><th>Teacher</th><th>P1</th><th>P2</th><th>P3</th><th>Final</th><th>Remarks</th></tr></thead><tbody>
        {grades.map((g, i) => <tr key={i}><td>{g.code}</td><td>{g.title}</td><td>{g.section}</td><td>{g.teacher}</td><td className="num">{cell(g.p1)}</td><td className="num">{cell(g.p2)}</td><td className="num">{cell(g.p3)}</td><td>{g.final_grade}</td><td>{g.remarks}</td></tr>)}</tbody></table></div>
    <div className="card"><h3>Concerns</h3>{concerns.length ? <ul>{concerns.map((c) => <li key={c.id}><Link href={`/concerns/${c.id}`}>{c.title}</Link> <span className="chip">{c.status}</span></li>)}</ul> : <p className="muted">No concerns recorded.</p>}</div>
  </>);
}
