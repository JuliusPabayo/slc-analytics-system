import { Chip } from "@/components/Chip";
import { approveRuleSet } from "../actions";

export function RuleSetTable({ rules }: { rules: any[] }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Name</th><th>Effective from</th><th>Pass mark</th><th>Student Y / R (failed ≥)</th><th>Subject Green ≤ / Yellow ≤ (%)</th><th>Status</th><th></th></tr></thead>
      <tbody>{rules.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.term}</td><td className="num">{r.passing_mark}</td>
        <td className="num">{r.student_yellow_min} / {r.student_red_min}</td><td className="num">{r.subject_green_max} / {r.subject_yellow_max}</td><td><Chip>{r.status}</Chip></td>
        <td>{r.status === "DRAFT" && <form action={approveRuleSet}><input type="hidden" name="id" value={r.id} /><button className="btn">Approve</button></form>}</td></tr>)}</tbody>
    </table></div>
  );
}
