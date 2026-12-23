import { pct } from "@/lib/analytics";

/** Same definitions and denominators for every campus; counts always shown with rates. */
export function CampusTable({ rows, termLabel }: { rows: any[]; termLabel?: string }) {
  const rate = (n: number, t: number) => `${n} (${pct(n, t)}%)`;
  return (
    <div className="card tablewrap"><h3>System-computed results — {termLabel}</h3>
      <p className="muted">Counts and rates use the same definitions and denominators for every campus. Only campuses with imported data appear.</p>
      <table>
        <thead><tr><th>Campus</th><th>Period</th><th>Students (n)</th><th>Green</th><th>Yellow</th><th>Red</th><th>Subject groups in Red</th></tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}><td>{r.campus}</td><td>{r.period}</td><td className="num">{r.total}</td><td className="num">{rate(r.g, r.total)}</td>
            <td className="num">{rate(r.y, r.total)}</td><td className="num">{rate(r.r, r.total)}</td>
            <td className="num">{r.subjects?.r ?? 0}/{r.subjects?.total ?? 0} ({pct(r.subjects?.r ?? 0, r.subjects?.total ?? 0)}%)</td></tr>)}
          {!rows.length && <tr><td colSpan={7} className="muted">No data.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
