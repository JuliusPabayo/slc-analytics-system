import Link from "next/link";
import { Zone } from "@/components/Zone";
import { qs } from "@/lib/format";

/** Alphabetical on purpose: teacher results are indicators for review, never a ranking. */
export function TeacherTable({ rows, canRaise, term, period }: { rows: any[]; canRaise: boolean; term?: number; period: string }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Teacher</th><th>College</th><th>Sections</th><th>Failed / graded</th><th>Failure rate</th><th>Indicator</th><th></th></tr></thead>
      <tbody>{rows.map((s, i) => <tr key={i}><td>{s.full_name}</td><td>{s.college}</td><td className="num">{s.sections}</td>
        <td className="num">{s.failed_count} / {s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td><td><Zone z={s.zone} /></td>
        <td>{canRaise && s.zone === "RED" && <Link href={`/concerns/new${qs({ type: "TEACHER", teacher: s.teacher_id, period, term })}`}>Raise for ALC support</Link>}</td></tr>)}</tbody>
    </table></div>
  );
}
