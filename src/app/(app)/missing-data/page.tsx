import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";
import { runSnapshot } from "@/lib/analytics";

export default async function Missing() {
  await requireUser(["COO"]);
  const rows = await q<any>(`SELECT e.id, s.student_no, s.full_name, e.year_level, t.label term FROM enrollment e JOIN student s ON s.id=e.student_id JOIN academic_term t ON t.id=e.term_id WHERE e.year_level IS NULL ORDER BY s.full_name LIMIT 200`);
  async function fill(fd: FormData) {
    "use server";
    const me = await requireUser(["COO"]);
    const yl = Number(fd.get("year_level")); if (![1, 2, 3, 4, 5].includes(yl)) return;
    const e = await q1<any>("SELECT * FROM enrollment WHERE id=$1 AND year_level IS NULL", [Number(fd.get("id"))]); if (!e) return;
    await q("UPDATE enrollment SET year_level=$1 WHERE id=$2", [yl, e.id]);
    await audit(me, "MISSING_DATA_ADD", "enrollment", e.id, { field: "year_level", old: null, new: yl });
    const runs = await q<any>("SELECT DISTINCT period FROM snapshot_run WHERE term_id=$1 AND campus_id=$2", [e.term_id, e.campus_id]);
    for (const r of runs) await runSnapshot(e.term_id, e.campus_id, r.period, me.id);
    revalidatePath("/missing-data");
  }
  return (<>
    <h1>Missing data (COO)</h1>
    <div className="alert">The COO may complete missing <b>reference data</b> (here: year level of an enrollment). Official grade values imported from the SIS are never edited. Every change is written to the audit log and the affected zone snapshots are recalculated.</div>
    <div className="card tablewrap"><table><thead><tr><th>Student ID</th><th>Name</th><th>Term</th><th>Missing field</th><th>Add value</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.id}><td>{r.student_no}</td><td>{r.full_name}</td><td>{r.term}</td><td>Year level</td>
        <td><form action={fill} className="inline"><input type="hidden" name="id" value={r.id} /><select name="year_level">{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}</select> <button className="btn">Save</button></form></td></tr>)}
      {!rows.length && <tr><td colSpan={5} className="muted">Nothing is missing. 🎉</td></tr>}</tbody></table></div>
  </>);
}
