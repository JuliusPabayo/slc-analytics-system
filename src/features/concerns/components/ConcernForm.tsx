import { PERIODS } from "@/lib/analytics";
import { createConcern } from "../actions";

export type ConcernTarget =
  | { type: "STUDENT"; student: { id: number; full_name: string; student_no: string } }
  | { type: "SUBJECT"; course: { id: number; code: string; title: string } }
  | { type: "TEACHER"; teacher: { id: number; full_name: string } }
  | { type: "GENERAL" };

const describe = (t: ConcernTarget) =>
  t.type === "STUDENT" ? { label: `Student: ${t.student.full_name} (${t.student.student_no})`, title: `Academic risk – ${t.student.full_name}` }
  : t.type === "SUBJECT" ? { label: `Subject: ${t.course.code} – ${t.course.title}`, title: `High failure rate – ${t.course.code}` }
  : t.type === "TEACHER" ? { label: `Teacher indicator: ${t.teacher.full_name}`, title: `Review of results – ${t.teacher.full_name}` }
  : { label: "General concern", title: "" };

/** Form for opening a concern. The target is shown read-only; the server re-checks it on save. */
export function ConcernForm({ target, terms, term, period }: { target: ConcernTarget; terms: any[]; term?: string; period?: string }) {
  const d = describe(target);
  return (
    <form action={createConcern} className="card form">
      <p><b>{d.label}</b> <span className="muted">({target.type.toLowerCase()})</span></p>
      {target.type === "STUDENT" && <input type="hidden" name="student_id" value={target.student.id} />}
      {target.type === "SUBJECT" && <input type="hidden" name="course_id" value={target.course.id} />}
      {target.type === "TEACHER" && <input type="hidden" name="teacher_id" value={target.teacher.id} />}
      <div className="row">
        <label>Term<select name="term_id" defaultValue={term}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Period<select name="period" defaultValue={period ?? "P3"}>{PERIODS.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      <label>Title<input name="title" required maxLength={200} defaultValue={d.title} /></label>
      <label>Description / evidence<textarea name="description" rows={4} /></label>
      <button className="btn primary">Create concern</button>
    </form>
  );
}
