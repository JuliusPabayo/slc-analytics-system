import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";

export default async function Imports({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const terms = await q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC");
  const campuses = await q<any>("SELECT * FROM campus ORDER BY code");
  const rows = await q<any>(`SELECT b.*, t.label term, c.code campus, u.full_name by FROM import_batch b JOIN academic_term t ON t.id=b.term_id JOIN campus c ON c.id=b.campus_id LEFT JOIN app_user u ON u.id=b.uploaded_by ORDER BY b.id DESC LIMIT 100`);
  return (<>
    <h1>Excel imports</h1>
    {searchParams.error && <div className="alert err">{searchParams.error}</div>}
    <form action="/api/imports" method="post" encType="multipart/form-data" className="card form">
      <h3>Upload SIS export (.xlsx) — one grading period per import</h3>
      <div className="row"><label>Term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Campus<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}</select></label>
        <label>Grading period<select name="period"><option>P1</option><option>P2</option><option>P3</option></select></label></div>
      <p className="muted">The file has no campus column, so the campus is chosen here. Nothing is saved to the grade tables until you confirm on the preview screen.</p>
      <label>Excel file<input type="file" name="file" accept=".xlsx" required /></label><button className="btn primary">Upload &amp; validate</button>
    </form>
    <div className="card tablewrap"><h3>Import history</h3><table><thead><tr><th>#</th><th>File</th><th>Term</th><th>Campus</th><th>Period</th><th>Rows</th><th>Valid</th><th>Rejected</th><th>Status</th><th>Uploaded by</th><th>When</th></tr></thead><tbody>
      {rows.map((b) => <tr key={b.id}><td><Link href={`/admin/imports/${b.id}`}>{b.id}</Link></td><td>{b.filename}</td><td>{b.term}</td><td>{b.campus}</td><td>{b.period}</td><td className="num">{b.total_rows}</td><td className="num">{b.valid_rows}</td><td className="num">{b.rejected_rows}</td><td><span className="chip">{b.status}</span></td><td>{b.by}</td><td>{new Date(b.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>
  </>);
}
