import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";

export default async function Concerns({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const rows = await q<any>(`SELECT c.id, c.title, c.target_type, c.status, c.period, c.created_at, cp.code campus, cl.name college, a.full_name by,
      (SELECT count(*)::int FROM intervention i WHERE i.concern_id=c.id) interventions, (SELECT count(*)::int FROM referral r WHERE r.concern_id=c.id) referrals
    FROM concern c JOIN campus cp ON cp.id=c.campus_id JOIN college cl ON cl.id=c.college_id LEFT JOIN app_user a ON a.id=c.created_by
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2) AND ($3::text IS NULL OR c.status=$3) ORDER BY c.id DESC`,
    [u.role === "SLC" ? u.campus_id : null, u.role === "SLC" ? u.college_id : null, searchParams.status || null]);
  return (<>
    <h1>{u.role === "SLC" ? "Concerns & deliberation" : "Concerns (monitoring)"}</h1>
    {searchParams.denied && <div className="alert err">That record is outside your access.</div>}
    <form className="filters" method="get"><label>Status<select name="status" defaultValue={searchParams.status ?? ""}><option value="">All</option><option>OPEN</option><option>IN_PROGRESS</option><option>CLOSED</option></select></label><button className="btn">Filter</button>
      {u.role === "SLC" && <Link className="btn primary" href="/concerns/new?type=GENERAL">+ New concern</Link>}</form>
    <div className="card tablewrap"><table><thead><tr><th>#</th><th>Concern</th><th>Type</th><th>Period</th><th>Campus / College</th><th>Interventions</th><th>Referrals</th><th>Status</th><th>By</th></tr></thead><tbody>
      {rows.map((c) => <tr key={c.id}><td>{c.id}</td><td><Link href={`/concerns/${c.id}`}>{c.title}</Link></td><td>{c.target_type}</td><td>{c.period}</td><td>{c.campus} · {c.college}</td><td className="num">{c.interventions}</td><td className="num">{c.referrals}</td><td><span className="chip">{c.status}</span></td><td>{c.by}</td></tr>)}
      {!rows.length && <tr><td colSpan={9} className="muted">No concerns yet.</td></tr>}</tbody></table></div>
  </>);
}
