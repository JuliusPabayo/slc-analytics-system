import Link from "next/link";
import { Chip } from "@/components/Chip";

export function ImportHistory({ rows }: { rows: any[] }) {
  return (
    <div className="card tablewrap"><h3>Import history</h3><table>
      <thead><tr><th>#</th><th>File</th><th>Term</th><th>Campus</th><th>Period</th><th>Rows</th><th>Valid</th><th>Rejected</th><th>Status</th><th>Uploaded by</th><th>When</th></tr></thead>
      <tbody>{rows.map((b) => <tr key={b.id}><td><Link href={`/admin/imports/${b.id}`}>{b.id}</Link></td><td>{b.filename}</td><td>{b.term}</td><td>{b.campus}</td><td>{b.period}</td>
        <td className="num">{b.total_rows}</td><td className="num">{b.valid_rows}</td><td className="num">{b.rejected_rows}</td><td><Chip>{b.status}</Chip></td><td>{b.by}</td>
        <td>{new Date(b.created_at).toLocaleString()}</td></tr>)}</tbody>
    </table></div>
  );
}
