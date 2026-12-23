import Link from "next/link";
import { Zone } from "@/components/Zone";
import { qs } from "@/lib/format";

/** canRaise: show "Raise concern" links (SLC only). */
export function SubjectTable({ rows, canRaise, term, period }: { rows: any[]; canRaise: boolean; term?: number; period: string }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Code</th><th>Subject</th><th>Year</th><th>Failed / graded</th><th>Failure rate</th><th>Zone</th><th></th></tr></thead>
      <tbody>{rows.map((s, i) => <tr key={i}><td>{s.code}</td><td>{s.title}</td><td>{s.year_level ?? "—"}</td>
        <td className="num">{s.failed_count} / {s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td><td><Zone z={s.zone} /></td>
        <td>{canRaise && s.zone !== "GREEN" && <Link href={`/concerns/new${qs({ type: "SUBJECT", course: s.course_id, period, term })}`}>Raise concern</Link>}</td></tr>)}</tbody>
    </table></div>
  );
}
