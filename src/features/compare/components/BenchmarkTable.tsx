import { FilterForm } from "@/components/FilterForm";
import type { BenchmarkLevel } from "../queries";

const P = (v: any) => (v === null ? "—" : (Number(v) * 100).toFixed(1) + "%");

export function BenchmarkTable({ rows, level }: { rows: any[]; level: BenchmarkLevel }) {
  return (
    <div className="card tablewrap"><h3>Network benchmark — 1S 2026-27 collated summary workbook (rates only)</h3>
      <FilterForm><label>Level<select name="level" defaultValue={level}><option value="STUDENT">Student</option><option value="SUBJECT">Subject</option><option value="TEACHER">Teacher</option></select></label><button className="btn">Show</button></FilterForm>
      <p className="muted">Imported from the supplied workbook as read-only reference. Cells that were #REF! / #DIV/0! in the spreadsheet were skipped, not reproduced; counts are not available in that workbook.</p>
      <table>
        <thead><tr><th>School</th><th>Period</th><th>Green</th><th>Yellow</th><th>Red</th></tr></thead>
        <tbody>{rows.map((b) => <tr key={b.id}><td>{b.school}</td><td>{b.period}</td><td className="num">{P(b.gz)}</td><td className="num">{P(b.yz)}</td><td className="num">{P(b.rz)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
