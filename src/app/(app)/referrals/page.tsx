import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { canSeeRestricted } from "@/lib/concerns";

export default async function Referrals({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const rows = await q<any>(`SELECT r.*, c.title, c.id cid, cp.code campus, cl.name college FROM referral r JOIN concern c ON c.id=r.concern_id JOIN campus cp ON cp.id=c.campus_id JOIN college cl ON cl.id=c.college_id
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2) AND ($3::text IS NULL OR r.destination=$3) AND ($4::text IS NULL OR r.status=$4) ORDER BY r.id DESC`,
    [u.role === "SLC" ? u.campus_id : null, u.role === "SLC" ? u.college_id : null, searchParams.dest || null, searchParams.status || null]);
  return (<>
    <h1>Referral tracking</h1>
    <form className="filters" method="get"><label>Destination<select name="dest" defaultValue={searchParams.dest ?? ""}><option value="">All</option><option value="ALC">ALC</option><option value="SSP">SSP</option><option value="KSH">KSH</option></select></label>
      <label>Status<select name="status" defaultValue={searchParams.status ?? ""}><option value="">All</option><option>SENT</option><option>ACKNOWLEDGED</option><option>COMPLETED</option></select></label><button className="btn">Filter</button></form>
    <div className="card tablewrap"><table><thead><tr><th>Date</th><th>Destination</th><th>Concern</th><th>Campus · College</th><th>Status</th>{canSeeRestricted(u) && <th>Restricted note</th>}</tr></thead><tbody>
      {rows.map((r) => <tr key={r.id}><td>{new Date(r.referral_date).toISOString().slice(0, 10)}</td><td>{r.destination}</td><td><Link href={`/concerns/${r.cid}`}>{r.title}</Link></td><td>{r.campus} · {r.college}</td><td><span className="chip">{r.status}</span></td>{canSeeRestricted(u) && <td>{r.restricted_note ? "🔒 " + r.restricted_note : "—"}</td>}</tr>)}
      {!rows.length && <tr><td colSpan={6} className="muted">No referrals.</td></tr>}</tbody></table></div>
  </>);
}
