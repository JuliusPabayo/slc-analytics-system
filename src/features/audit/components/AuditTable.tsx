export function AuditTable({ rows }: { rows: any[] }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.user_email ?? "—"}</td><td><b>{r.action}</b></td>
        <td>{r.entity} {r.entity_id}</td><td className="muted">{r.details ? JSON.stringify(r.details) : ""}</td></tr>)}</tbody>
    </table></div>
  );
}
