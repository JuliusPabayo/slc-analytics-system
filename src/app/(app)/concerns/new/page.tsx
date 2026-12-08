import { redirect } from "next/navigation";
import { writer } from "@/lib/concerns";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";

export default async function NewConcern({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await writer();
  const student = sp.student ? await q1<any>("SELECT id, full_name, student_no, college_id FROM student WHERE id=$1", [Number(sp.student)]) : null;
  if (student && student.college_id !== u.college_id) redirect("/concerns?denied=1");
  const course = sp.course ? await q1<any>("SELECT id, code, title FROM course WHERE id=$1", [Number(sp.course)]) : null;
  const teacher = sp.teacher ? await q1<any>("SELECT id, full_name FROM teacher WHERE id=$1", [Number(sp.teacher)]) : null;
  const terms = await q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC");
  const type = student ? "STUDENT" : course ? "SUBJECT" : teacher ? "TEACHER" : "GENERAL";
  async function create(fd: FormData) {
    "use server";
    const me = await writer();
    const sid = fd.get("student_id") ? Number(fd.get("student_id")) : null;
    if (sid) { const s = await q1<any>("SELECT college_id FROM student WHERE id=$1", [sid]); if (!s || s.college_id !== me.college_id) redirect("/concerns?denied=1"); }
    const title = String(fd.get("title") ?? "").trim(); if (!title) return;
    const r = await q1<any>(`INSERT INTO concern(term_id,campus_id,college_id,period,target_type,student_id,course_id,teacher_id,title,description,created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [Number(fd.get("term_id")), me.campus_id, me.college_id, String(fd.get("period")), String(fd.get("target_type")), sid,
      fd.get("course_id") ? Number(fd.get("course_id")) : null, fd.get("teacher_id") ? Number(fd.get("teacher_id")) : null, title, String(fd.get("description") ?? ""), me.id]);
    await audit(me, "CONCERN_CREATE", "concern", r!.id, { title });
    redirect(`/concerns/${r!.id}`);
  }
  const target = student ? `Student: ${student.full_name} (${student.student_no})` : course ? `Subject: ${course.code} – ${course.title}` : teacher ? `Teacher indicator: ${teacher.full_name}` : "General concern";
  return (<>
    <h1>New concern</h1>
    <form action={create} className="card form">
      <p><b>{target}</b></p>
      <input type="hidden" name="target_type" value={type} />{student && <input type="hidden" name="student_id" value={student.id} />}
      {course && <input type="hidden" name="course_id" value={course.id} />}{teacher && <input type="hidden" name="teacher_id" value={teacher.id} />}
      <div className="row"><label>Term<select name="term_id" defaultValue={sp.term}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Period<select name="period" defaultValue={sp.period ?? "P3"}>{["P1", "P2", "P3"].map((p) => <option key={p}>{p}</option>)}</select></label></div>
      <label>Title<input name="title" required maxLength={200} defaultValue={student ? `Academic risk – ${student.full_name}` : course ? `High failure rate – ${course.code}` : teacher ? `Review of results – ${teacher.full_name}` : ""} /></label>
      <label>Description / evidence<textarea name="description" rows={4} /></label>
      <button className="btn primary">Create concern</button>
    </form>
  </>);
}
