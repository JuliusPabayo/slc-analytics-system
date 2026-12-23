import Link from "next/link";
import { Zone } from "@/components/Zone";

export function StudentTable({ rows }: { rows: any[] }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Student ID</th><th>Name</th><th>College</th><th>Year</th><th>Failed / graded</th><th>Zone</th></tr></thead>
      <tbody>{rows.map((s) => <tr key={s.id}><td>{s.student_no}</td><td><Link href={`/students/${s.id}`}>{s.full_name}</Link></td><td>{s.college}</td>
        <td>{s.year_level ?? "—"}</td><td className="num">{s.failed_count} / {s.graded_count}</td><td><Zone z={s.zone} /></td></tr>)}</tbody>
    </table></div>
  );
}
