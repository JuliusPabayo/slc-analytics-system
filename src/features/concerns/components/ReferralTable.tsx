import Link from "next/link";
import { isoDate } from "@/lib/format";
import { Chip } from "@/components/Chip";

export function ReferralTable({ rows, showRestricted }: { rows: any[]; showRestricted: boolean }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Date</th><th>Destination</th><th>Concern</th><th>Campus · College</th><th>Status</th>{showRestricted && <th>Restricted note</th>}</tr></thead>
      <tbody>
        {rows.map((r) => <tr key={r.id}><td>{isoDate(r.referral_date)}</td><td>{r.destination}</td><td><Link href={`/concerns/${r.cid}`}>{r.title}</Link></td>
          <td>{r.campus} · {r.college}</td><td><Chip>{r.status}</Chip></td>{showRestricted && <td>{r.restricted_note ? "🔒 " + r.restricted_note : "—"}</td>}</tr>)}
        {!rows.length && <tr><td colSpan={6} className="muted">No referrals.</td></tr>}
      </tbody>
    </table></div>
  );
}
