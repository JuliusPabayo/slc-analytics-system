import Link from "next/link";
import { Stat, StatGrid } from "@/components/Stat";
import { Chip } from "@/components/Chip";
import { Alert } from "@/components/Alert";
import { confirmImport, cancelPendingImport } from "../actions";
import type { ImportPreview } from "../queries";

export function ImportPreviewView({ p, error }: { p: ImportPreview; error?: string }) {
  const b = p.batch;
  return (<>
    <p><Link href="/admin/imports">← Imports</Link></p>
    <h1>Import #{b.id}: {b.filename} <Chip>{b.status}</Chip></h1>
    <Alert tone="err">{error}</Alert>
    <p className="muted">{b.term} · {b.campus} · period {b.period} · file fingerprint {b.file_hash.slice(0, 16)}… (original file retained)</p>
    <StatGrid>
      <Stat label="Rows detected" value={b.total_rows} />
      <Stat label="Accepted" value={b.valid_rows} />
      <Stat label="Rejected" value={b.rejected_rows} tone={b.rejected_rows ? "red" : undefined} />
      <Stat label="Committed grade records" value={b.committed_rows} />
      {p.skipped > 0 && <Stat label="Skipped (already imported by another batch)" value={p.skipped} tone="yellow" />}
    </StatGrid>
    {b.status === "PREVIEW" && <div className="card">
      <p>Rejected rows are <b>not</b> imported and existing grades are never overwritten. Review the error report below, then confirm.</p>
      <form action={confirmImport.bind(null, b.id)} className="inlineForm"><button className="btn primary">Confirm import of {b.valid_rows} rows</button></form>{" "}
      <form action={cancelPendingImport.bind(null, b.id)} className="inlineForm"><button className="btn ghost">Cancel</button></form>
    </div>}
    <div className="card tablewrap"><h3>Validation summary</h3><table>
      <thead><tr><th>Severity</th><th>Issue</th><th>Rows</th><th>Example</th></tr></thead>
      <tbody>{p.summary.map((s, i) => <tr key={i}><td><Chip tone={s.severity === "ERROR" ? "bad" : undefined}>{s.severity}</Chip></td><td>{s.issue_type}</td><td className="num">{s.n}</td><td>{s.example}</td></tr>)}
        {!p.summary.length && <tr><td colSpan={4} className="muted">No issues found.</td></tr>}</tbody>
    </table></div>
    {p.issues.length > 0 && <div className="card tablewrap"><h3>Error report (first 100)</h3><table>
      <thead><tr><th>Excel row</th><th>Severity</th><th>Type</th><th>Message</th></tr></thead>
      <tbody>{p.issues.map((s) => <tr key={s.id}><td>{s.row_number}</td><td>{s.severity}</td><td>{s.issue_type}</td><td>{s.message}</td></tr>)}</tbody>
    </table></div>}
    <div className="card tablewrap"><h3>Preview of accepted rows</h3><table>
      <thead><tr><th>Row</th><th>Student ID</th><th>Name</th><th>Subject</th><th>Section</th><th>Teacher</th><th>{b.period}</th></tr></thead>
      <tbody>{p.sample.map((s) => <tr key={s.row_number}><td>{s.row_number}</td><td>{s.raw.student_no}</td><td>{s.raw.name}</td><td>{s.raw.code}</td>
        <td>{s.raw.section}</td><td>{s.raw.teacher}</td><td>{s.raw.score ?? s.raw.score_raw}</td></tr>)}</tbody>
    </table></div>
  </>);
}
