import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";

export default async function AuditPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const rows = await q<any>(`SELECT * FROM audit_log WHERE ($1::text IS NULL OR action ILIKE '%'||$1||'%' OR user_email ILIKE '%'||$1||'%') ORDER BY id DESC LIMIT 300`, [searchParams.s || null]);
  return (<>
    <h1>Audit log</h1>
    <form className="filters" method="get"><label>Search action or user<input name="s" defaultValue={searchParams.s ?? ""} /></label><button className="btn">Search</button></form>
    <div className="card tablewrap"><table><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.user_email ?? "—"}</td><td><b>{r.action}</b></td><td>{r.entity} {r.entity_id}</td><td className="muted">{r.details ? JSON.stringify(r.details) : ""}</td></tr>)}</tbody></table></div>
  </>);
}
