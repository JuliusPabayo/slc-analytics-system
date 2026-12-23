import { pct } from "@/lib/analytics";

type Row = { label: string; green: number; yellow: number; red: number; total: number };

/** Green / Yellow / Red counts with their rates. Percentages are never shown without counts. */
export function ZoneCountTable({ first, rows }: { first: string; rows: Row[] }) {
  const cell = (n: number, t: number) => <td className="num">{n} ({pct(n, t)}%)</td>;
  return (
    <table>
      <thead><tr><th>{first}</th><th>Green</th><th>Yellow</th><th>Red</th><th>Total</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td>{cell(r.green, r.total)}{cell(r.yellow, r.total)}{cell(r.red, r.total)}<td className="num">{r.total}</td></tr>)}</tbody>
    </table>
  );
}

export const yearRows = (rows: any[]): Row[] =>
  rows.map((r) => ({ label: r.yl === "Unspecified" ? r.yl : `Year ${r.yl}`, green: r.g, yellow: r.y, red: r.r, total: r.total }));
export const periodRows = (rows: any[]): Row[] =>
  rows.map((r) => ({ label: r.period, green: r.green, yellow: r.yellow, red: r.red, total: r.total }));
