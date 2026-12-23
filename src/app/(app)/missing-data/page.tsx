import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q, q1, tx } from "@/lib/db";
import { audit } from "@/lib/audit";
import { runSnapshot } from "@/lib/analytics";

const YEAR_LEVELS = [1, 2, 3, 4, 5];

export default async function Missing({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["COO"]);
  // missing in the SIS import AND not yet supplied by the COO
  const rows = await q<any>(`SELECT e.id, s.student_no, s.full_name, t.label term FROM enrollment e JOIN student s ON s.id=e.student_id JOIN academic_term t ON t.id=e.term_id
    WHERE e.year_level IS NULL AND NOT EXISTS (SELECT 1 FROM year_level_supplement y WHERE y.enrollment_id=e.id) ORDER BY s.full_name LIMIT 200`);
  const history = await q<any>(`SELECT y.id, y.year_level, y.reason, y.created_at, s.student_no, s.full_name, t.label term, u.email
    FROM year_level_supplement y JOIN enrollment e ON e.id=y.enrollment_id JOIN student s ON s.id=e.student_id JOIN academic_term t ON t.id=e.term_id
    JOIN app_user u ON u.id=y.created_by ORDER BY y.id DESC LIMIT 50`);
  async function fill(fd: FormData) {
    "use server";
    const me = await requireUser(["COO"]);
    const yl = Number(fd.get("year_level")), reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
    if (!YEAR_LEVELS.includes(yl)) redirect("/missing-data?error=" + encodeURIComponent("Choose a valid year level."));
    if (!reason) redirect("/missing-data?error=" + encodeURIComponent("A reason or source is required for every added value."));
    // one transaction: the supplement, its audit entry and the recalculated zones are saved together or not at all
    await tx(async (c) => {
      const e = await q1<any>(`SELECT * FROM enrollment WHERE id=$1 AND year_level IS NULL FOR UPDATE`, [Number(fd.get("id"))], c);
      if (!e || (await q1("SELECT 1 FROM year_level_supplement WHERE enrollment_id=$1", [e.id], c))) return; // already filled
      const y = (await q1<any>(`INSERT INTO year_level_supplement(enrollment_id,year_level,reason,created_by) VALUES($1,$2,$3,$4) RETURNING id`, [e.id, yl, reason, me.id], c))!;
      await audit(me, "MISSING_DATA_ADD", "enrollment", e.id, { field: "year_level", sis_value: null, added_value: yl, reason, supplement_id: y.id }, c);
      const runs = await q<any>("SELECT DISTINCT period FROM snapshot_run WHERE term_id=$1 AND campus_id=$2", [e.term_id, e.campus_id], c);
      for (const r of runs) await runSnapshot(e.term_id, e.campus_id, r.period, me.id, null, c);
    });
    revalidatePath("/missing-data");
  }
  return (<>
    <h1>Missing data (COO)</h1>
    {searchParams.error && <div className="alert err">{searchParams.error}</div>}
    <div className="alert">The COO may complete missing <b>reference data</b> (here: year level of an enrollment). The value is stored <b>beside</b> the
      SIS import, which is never changed, together with who added it and why. Official grade values are never edited. Every addition is written to
      the audit log and the affected zones are recalculated; earlier snapshots keep the data they were calculated with.</div>
    <div className="card tablewrap"><h3>Missing year levels</h3><table><thead><tr><th>Student ID</th><th>Name</th><th>Term</th><th>Add year level</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.id}><td>{r.student_no}</td><td>{r.full_name}</td><td>{r.term}</td>
        <td><form action={fill} className="inline"><input type="hidden" name="id" value={r.id} />
          <select name="year_level">{YEAR_LEVELS.map((y) => <option key={y} value={y}>Year {y}</option>)}</select>{" "}
          <input name="reason" required maxLength={500} placeholder="Reason / source (e.g. registrar record)" />{" "}
          <button className="btn">Save</button></form></td></tr>)}
      {!rows.length && <tr><td colSpan={4} className="muted">Nothing is missing. 🎉</td></tr>}</tbody></table></div>
    {history.length > 0 && <div className="card tablewrap"><h3>Values added by the COO (latest 50)</h3><table><thead><tr><th>Student</th><th>Term</th><th>Year level</th><th>Reason</th><th>Added by</th><th>When</th></tr></thead><tbody>
      {history.map((h) => <tr key={h.id}><td>{h.student_no} {h.full_name}</td><td>{h.term}</td><td className="num">{h.year_level}</td><td>{h.reason}</td><td>{h.email}</td><td>{new Date(h.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}
  </>);
}
