import { redirect } from "next/navigation";
import { writer, studentForScope, courseForScope, teacherForScope } from "@/lib/concerns";
import { PERIODS } from "@/lib/analytics";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";

const deny = () => redirect("/concerns?denied=1");

export default async function NewConcern({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await writer();
  // every target ID from the URL is checked against the SLC's campus AND college before anything about it is shown
  const student = sp.student ? (await studentForScope(u, Number(sp.student))) ?? deny() : null;
  const course = sp.course ? (await courseForScope(u, Number(sp.course))) ?? deny() : null;
  const teacher = sp.teacher ? (await teacherForScope(u, Number(sp.teacher))) ?? deny() : null;
  const terms = await q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC");
  const type = student ? "STUDENT" : course ? "SUBJECT" : teacher ? "TEACHER" : "GENERAL";
  async function create(fd: FormData) {
    "use server";
    const me = await writer();
    const id = (k: string) => (fd.get(k) ? Number(fd.get(k)) : null);
    // re-check on save: hidden form fields can be edited in the browser
    const sid = id("student_id"), cid = id("course_id"), tid = id("teacher_id");
    if (sid !== null && !(await studentForScope(me, sid))) deny();
    if (cid !== null && !(await courseForScope(me, cid))) deny();
    if (tid !== null && !(await teacherForScope(me, tid))) deny();
    const termId = Number(fd.get("term_id")), period = String(fd.get("period"));
    if (!(await q1("SELECT 1 FROM academic_term WHERE id=$1", [termId])) || !(PERIODS as readonly string[]).includes(period)) deny();
    const targetType = sid ? "STUDENT" : cid ? "SUBJECT" : tid ? "TEACHER" : "GENERAL"; // derived on the server, not trusted from the form
    const title = String(fd.get("title") ?? "").trim().slice(0, 200); if (!title) return;
    const r = await q1<any>(`INSERT INTO concern(term_id,campus_id,college_id,period,target_type,student_id,course_id,teacher_id,title,description,created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [termId, me.campus_id, me.college_id, period, targetType, sid, cid, tid, title, String(fd.get("description") ?? ""), me.id]);
    await audit(me, "CONCERN_CREATE", "concern", r!.id, { title, target: targetType });
    redirect(`/concerns/${r!.id}`);
  }
  const target = student ? `Student: ${student.full_name} (${student.student_no})` : course ? `Subject: ${course.code} – ${course.title}` : teacher ? `Teacher indicator: ${teacher.full_name}` : "General concern";
  return (<>
    <h1>New concern</h1>
    <form action={create} className="card form">
      <p><b>{target}</b> <span className="muted">({type.toLowerCase()})</span></p>
      {student && <input type="hidden" name="student_id" value={student.id} />}
      {course && <input type="hidden" name="course_id" value={course.id} />}{teacher && <input type="hidden" name="teacher_id" value={teacher.id} />}
      <div className="row"><label>Term<select name="term_id" defaultValue={sp.term}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Period<select name="period" defaultValue={sp.period ?? "P3"}>{["P1", "P2", "P3"].map((p) => <option key={p}>{p}</option>)}</select></label></div>
      <label>Title<input name="title" required maxLength={200} defaultValue={student ? `Academic risk – ${student.full_name}` : course ? `High failure rate – ${course.code}` : teacher ? `Review of results – ${teacher.full_name}` : ""} /></label>
      <label>Description / evidence<textarea name="description" rows={4} /></label>
      <button className="btn primary">Create concern</button>
    </form>
  </>);
}
