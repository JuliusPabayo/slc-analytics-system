import Link from "next/link";
import { Chip } from "@/components/Chip";

export function ConcernTable({ rows }: { rows: any[] }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>#</th><th>Concern</th><th>Type</th><th>Period</th><th>Campus / College</th><th>Interventions</th><th>Referrals</th><th>Status</th><th>By</th></tr></thead>
      <tbody>
        {rows.map((c) => <tr key={c.id}><td>{c.id}</td><td><Link href={`/concerns/${c.id}`}>{c.title}</Link></td><td>{c.target_type}</td><td>{c.period}</td>
          <td>{c.campus} · {c.college}</td><td className="num">{c.interventions}</td><td className="num">{c.referrals}</td><td><Chip>{c.status}</Chip></td><td>{c.by}</td></tr>)}
        {!rows.length && <tr><td colSpan={9} className="muted">No concerns yet.</td></tr>}
      </tbody>
    </table></div>
  );
}
