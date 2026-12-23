import { PERIODS } from "@/lib/analytics";
import { recalculateZones, verifyRun } from "../actions";

export function RecalculateForm({ terms, campuses }: { terms: any[]; campuses: any[] }) {
  return (
    <form action={recalculateZones} className="card form"><h3>Recalculate zones</h3>
      <div className="row">
        <label>Term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Campus<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
        <label>Period<select name="period">{PERIODS.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      <button className="btn">Run calculation</button>
    </form>
  );
}

export function SnapshotRunTable({ runs }: { runs: any[] }) {
  return (
    <div className="card tablewrap"><h3>Current snapshot runs &amp; reproducibility check</h3><table>
      <thead><tr><th>Run</th><th>Term</th><th>Campus</th><th>Period</th><th>Rule set</th><th>Students</th><th>Created</th><th></th></tr></thead>
      <tbody>{runs.map((r) => <tr key={r.id}><td>#{r.id}</td><td>{r.term}</td><td>{r.campus}</td><td>{r.period}</td><td>#{r.rule_set_id}</td>
        <td className="num">{r.students}</td><td>{new Date(r.created_at).toLocaleString()}</td>
        <td><form action={verifyRun}><input type="hidden" name="run" value={r.id} /><button className="btn ghost">Verify</button></form></td></tr>)}</tbody>
    </table></div>
  );
}
