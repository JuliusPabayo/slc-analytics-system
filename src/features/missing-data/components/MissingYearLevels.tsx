import { addYearLevel } from "../actions";
import { YEAR_LEVELS } from "../queries";

export function MissingYearLevels({ rows }: { rows: any[] }) {
  return (
    <div className="card tablewrap"><h3>Missing year levels</h3><table>
      <thead><tr><th>Student ID</th><th>Name</th><th>Term</th><th>Add year level</th></tr></thead>
      <tbody>
        {rows.map((r) => <tr key={r.id}><td>{r.student_no}</td><td>{r.full_name}</td><td>{r.term}</td>
          <td><form action={addYearLevel} className="inline"><input type="hidden" name="id" value={r.id} />
            <select name="year_level">{YEAR_LEVELS.map((y) => <option key={y} value={y}>Year {y}</option>)}</select>{" "}
            <input name="reason" required maxLength={500} placeholder="Reason / source (e.g. registrar record)" />{" "}
            <button className="btn">Save</button></form></td></tr>)}
        {!rows.length && <tr><td colSpan={4} className="muted">Nothing is missing. 🎉</td></tr>}
      </tbody>
    </table></div>
  );
}
