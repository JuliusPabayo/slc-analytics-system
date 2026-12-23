export function SupplementHistory({ rows }: { rows: any[] }) {
  if (!rows.length) return null;
  return (
    <div className="card tablewrap"><h3>Values added by the COO (latest 50)</h3><table>
      <thead><tr><th>Student</th><th>Term</th><th>Year level</th><th>Reason</th><th>Added by</th><th>When</th></tr></thead>
      <tbody>{rows.map((h) => <tr key={h.id}><td>{h.student_no} {h.full_name}</td><td>{h.term}</td><td className="num">{h.year_level}</td>
        <td>{h.reason}</td><td>{h.email}</td><td>{new Date(h.created_at).toLocaleString()}</td></tr>)}</tbody>
    </table></div>
  );
}
