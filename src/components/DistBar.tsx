import { pct, type Dist } from "@/lib/analytics";
import { Zone } from "./Zone";
import styles from "./DistBar.module.css";

/** Green / Yellow / Red distribution as a stacked bar plus a counts-and-rates table. */
export function DistBar({ title, d, unit }: { title: string; d: Dist; unit: string }) {
  const rows: [string, number, string][] = [["Green", d.green, "GREEN"], ["Yellow", d.yellow, "YELLOW"], ["Red", d.red, "RED"]];
  return (
    <div className="card"><h3>{title}</h3>
      <div className={styles.bar}>
        {/* width is data, so it stays inline */}
        {rows.map(([n, v, k]) => <div key={k} className={`${styles.seg} ${styles[k]}`} style={{ width: `${pct(v, d.total)}%` }} title={`${n}: ${v}`} />)}
      </div>
      <table className="mini"><tbody>
        {rows.map(([, v, k]) => <tr key={k}><td><Zone z={k} /></td><td className="num">{v.toLocaleString()} {unit}</td><td className="num">{pct(v, d.total)}%</td></tr>)}
        <tr><td><b>Total</b></td><td className="num"><b>{d.total.toLocaleString()}</b></td><td></td></tr>
      </tbody></table>
    </div>
  );
}
