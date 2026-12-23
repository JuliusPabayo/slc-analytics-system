import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { runSnapshot, verifySnapshot } from "@/lib/analytics";
import { validateRuleSet } from "@/lib/rules";

const num = (fd: FormData, k: string) => Number(fd.get(k));
export default async function Rules({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const rules = await q<any>("SELECT r.*, t.label term FROM zone_rule_set r JOIN academic_term t ON t.id=r.effective_term_id ORDER BY t.sort_order DESC, r.id DESC");
  const terms = await q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC"), campuses = await q<any>("SELECT * FROM campus ORDER BY code");
  const runs = await q<any>(`SELECT r.id, t.label term, c.code campus, r.period, r.rule_set_id, r.created_at, (SELECT count(*)::int FROM student_zone_snapshot z WHERE z.run_id=r.id) students
    FROM current_run r JOIN academic_term t ON t.id=r.term_id JOIN campus c ON c.id=r.campus_id ORDER BY t.sort_order DESC, c.code, r.period`);
  async function create(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]);
    const input = { name: String(fd.get("name") ?? ""), passing_mark: num(fd, "passing_mark"), student_yellow_min: num(fd, "ymin"), student_red_min: num(fd, "rmin"),
      subject_green_max: num(fd, "gmax"), subject_yellow_max: num(fd, "ymax") };
    const errs = validateRuleSet(input);
    if (errs.length) redirect("/admin/rules?error=" + encodeURIComponent(errs.join(" ")));
    const r = await q<any>(`INSERT INTO zone_rule_set(name,effective_term_id,passing_mark,student_yellow_min,student_red_min,subject_green_max,subject_yellow_max,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [input.name.trim(), num(fd, "term_id"), input.passing_mark, input.student_yellow_min, input.student_red_min, input.subject_green_max, input.subject_yellow_max, String(fd.get("notes") ?? ""), me.id]);
    await audit(me, "RULESET_CREATE", "zone_rule_set", r[0].id); revalidatePath("/admin/rules"); }
  async function approve(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]);
    await q("UPDATE zone_rule_set SET status='APPROVED', approved_by=$2 WHERE id=$1 AND status='DRAFT'", [num(fd, "id"), me.id]); await audit(me, "RULESET_APPROVE", "zone_rule_set", num(fd, "id")); revalidatePath("/admin/rules"); }
  async function recalc(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]);
    const id = await runSnapshot(num(fd, "term_id"), num(fd, "campus_id"), String(fd.get("period")), me.id).catch((e) => { redirect("/admin/rules?msg=" + encodeURIComponent(e.message)); });
    await audit(me, "SNAPSHOT_RUN", "snapshot_run", id); redirect("/admin/rules?msg=" + encodeURIComponent(`New snapshot run #${id} created. Earlier runs are kept unchanged.`)); }
  async function verify(fd: FormData) { "use server"; await requireUser(["ADMIN"]); const v = await verifySnapshot(num(fd, "run"));
    redirect("/admin/rules?msg=" + encodeURIComponent(v.ok ? `Run #${v.runId}: recalculated results match the saved snapshot ✔` : `Run #${v.runId}: ${v.mismatches} mismatches ✘`)); }
  return (<>
    <h1>Zone rule sets</h1>
    {searchParams.msg && <div className="alert ok">{searchParams.msg}</div>}
    {searchParams.error && <div className="alert err">{searchParams.error}</div>}
    <p className="muted">Thresholds are configurable and tied to an effective term. The rule set in force for a term is the latest <b>approved</b> set whose effective term is not later than it. Existing snapshots keep the rule set they were computed with. Initial values must still be confirmed with PHINMA.</p>
    <div className="card tablewrap"><table><thead><tr><th>Name</th><th>Effective from</th><th>Pass mark</th><th>Student Y / R (failed ≥)</th><th>Subject Green ≤ / Yellow ≤ (%)</th><th>Status</th><th></th></tr></thead><tbody>
      {rules.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.term}</td><td className="num">{r.passing_mark}</td><td className="num">{r.student_yellow_min} / {r.student_red_min}</td><td className="num">{r.subject_green_max} / {r.subject_yellow_max}</td><td><span className="chip">{r.status}</span></td>
        <td>{r.status === "DRAFT" && <form action={approve}><input type="hidden" name="id" value={r.id} /><button className="btn">Approve</button></form>}</td></tr>)}</tbody></table></div>
    <form action={create} className="card form"><h3>New rule set (saved as draft)</h3><div className="row"><label>Name<input name="name" required /></label><label>Effective term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <label>Passing mark<input name="passing_mark" type="number" step="0.01" min={0.01} max={100} required defaultValue={60} /></label><label>Student Yellow at ≥ failed<input name="ymin" type="number" min={1} step={1} required defaultValue={1} /></label><label>Student Red at ≥ failed<input name="rmin" type="number" min={2} step={1} required defaultValue={2} /></label>
      <label>Subject Green up to %<input name="gmax" type="number" step="0.01" min={0} max={99.99} required defaultValue={10} /></label><label>Subject Yellow up to %<input name="ymax" type="number" step="0.01" min={0.01} max={99.99} required defaultValue={40} /></label></div><label>Notes<input name="notes" /></label><button className="btn primary">Save draft</button></form>
    <form action={recalc} className="card form"><h3>Recalculate zones</h3><div className="row"><label>Term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Campus<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
      <label>Period<select name="period"><option>P1</option><option>P2</option><option>P3</option></select></label></div><button className="btn">Run calculation</button></form>
    <div className="card tablewrap"><h3>Current snapshot runs &amp; reproducibility check</h3><table><thead><tr><th>Run</th><th>Term</th><th>Campus</th><th>Period</th><th>Rule set</th><th>Students</th><th>Created</th><th></th></tr></thead><tbody>
      {runs.map((r) => <tr key={r.id}><td>#{r.id}</td><td>{r.term}</td><td>{r.campus}</td><td>{r.period}</td><td>#{r.rule_set_id}</td><td className="num">{r.students}</td><td>{new Date(r.created_at).toLocaleString()}</td><td><form action={verify}><input type="hidden" name="run" value={r.id} /><button className="btn ghost">Verify</button></form></td></tr>)}</tbody></table></div>
  </>);
}
