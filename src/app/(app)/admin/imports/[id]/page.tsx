import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { commitImport, cancelImport } from "@/lib/importer";

export default async function ImportPreview({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const b = await q1<any>(`SELECT b.*, t.label term, c.code campus FROM import_batch b JOIN academic_term t ON t.id=b.term_id JOIN campus c ON c.id=b.campus_id WHERE b.id=$1`, [id]);
  if (!b) notFound();
  const summary = await q<any>("SELECT severity, issue_type, count(*)::int n, min(message) example FROM import_row_issue WHERE batch_id=$1 GROUP BY 1,2 ORDER BY 1,3 DESC", [id]);
  const issues = await q<any>("SELECT * FROM import_row_issue WHERE batch_id=$1 ORDER BY (severity='ERROR') DESC, row_number LIMIT 100", [id]);
  const sample = await q<any>("SELECT row_number, raw FROM import_row WHERE batch_id=$1 AND status NOT IN ('REJECTED','SKIPPED') ORDER BY row_number LIMIT 8", [id]);
  const skipped = (await q1<any>("SELECT count(*)::int n FROM import_row WHERE batch_id=$1 AND status='SKIPPED'", [id]))!.n;
  async function commit() { "use server"; const me = await requireUser(["ADMIN"]);
    try { await commitImport(id, me); } catch (e: any) { redirect(`/admin/imports/${id}?error=${encodeURIComponent(e.message)}`); } redirect(`/admin/imports/${id}`); }
  async function cancel() { "use server"; const me = await requireUser(["ADMIN"]); await cancelImport(id, me); redirect("/admin/imports"); }
  return (<>
    <p><Link href="/admin/imports">← Imports</Link></p>
    <h1>Import #{b.id}: {b.filename} <span className="chip">{b.status}</span></h1>
    {searchParams.error && <div className="alert err">{searchParams.error}</div>}
    <p className="muted">{b.term} · {b.campus} · period {b.period} · file fingerprint {b.file_hash.slice(0, 16)}… (original file retained)</p>
    <div className="stats"><div className="stat"><div className="stat-v">{b.total_rows}</div><div className="stat-l">Rows detected</div></div><div className="stat"><div className="stat-v">{b.valid_rows}</div><div className="stat-l">Accepted</div></div>
      <div className={`stat ${b.rejected_rows ? "red" : ""}`}><div className="stat-v">{b.rejected_rows}</div><div className="stat-l">Rejected</div></div><div className="stat"><div className="stat-v">{b.committed_rows}</div><div className="stat-l">Committed grade records</div></div>
      {skipped > 0 && <div className="stat yellow"><div className="stat-v">{skipped}</div><div className="stat-l">Skipped (already imported by another batch)</div></div>}</div>
    {b.status === "PREVIEW" && <div className="card"><p>Rejected rows are <b>not</b> imported and existing grades are never overwritten. Review the error report below, then confirm.</p>
      <form action={commit} style={{ display: "inline" }}><button className="btn primary">Confirm import of {b.valid_rows} rows</button></form> <form action={cancel} style={{ display: "inline" }}><button className="btn ghost">Cancel</button></form></div>}
    <div className="card tablewrap"><h3>Validation summary</h3><table><thead><tr><th>Severity</th><th>Issue</th><th>Rows</th><th>Example</th></tr></thead><tbody>
      {summary.map((s, i) => <tr key={i}><td><span className={`chip ${s.severity === "ERROR" ? "bad" : ""}`}>{s.severity}</span></td><td>{s.issue_type}</td><td className="num">{s.n}</td><td>{s.example}</td></tr>)}
      {!summary.length && <tr><td colSpan={4} className="muted">No issues found.</td></tr>}</tbody></table></div>
    {issues.length > 0 && <div className="card tablewrap"><h3>Error report (first 100)</h3><table><thead><tr><th>Excel row</th><th>Severity</th><th>Type</th><th>Message</th></tr></thead><tbody>{issues.map((s) => <tr key={s.id}><td>{s.row_number}</td><td>{s.severity}</td><td>{s.issue_type}</td><td>{s.message}</td></tr>)}</tbody></table></div>}
    <div className="card tablewrap"><h3>Preview of accepted rows</h3><table><thead><tr><th>Row</th><th>Student ID</th><th>Name</th><th>Subject</th><th>Section</th><th>Teacher</th><th>{b.period}</th></tr></thead><tbody>
      {sample.map((s) => <tr key={s.row_number}><td>{s.row_number}</td><td>{s.raw.student_no}</td><td>{s.raw.name}</td><td>{s.raw.code}</td><td>{s.raw.section}</td><td>{s.raw.teacher}</td><td>{s.raw.score ?? s.raw.score_raw}</td></tr>)}</tbody></table></div>
  </>);
}
