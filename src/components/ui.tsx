import Link from "next/link";
import { Ctx } from "@/lib/ctx";
import { User } from "@/lib/auth";
import { pct, Dist } from "@/lib/analytics";

export const Zone = ({ z }: { z: string }) => <span className={`zone z-${z}`}>{z === "GREEN" ? "Green" : z === "YELLOW" ? "Yellow" : z === "RED" ? "Red" : z}</span>;
export const Stat = ({ label, value, sub, tone }: { label: string; value: any; sub?: string; tone?: string }) => (
  <div className={`stat ${tone ?? ""}`}><div className="stat-v">{value}</div><div className="stat-l">{label}</div>{sub && <div className="stat-s">{sub}</div>}</div>
);
export function DistBar({ title, d, unit }: { title: string; d: Dist; unit: string }) {
  const rows: [string, number, string][] = [["Green", d.green, "GREEN"], ["Yellow", d.yellow, "YELLOW"], ["Red", d.red, "RED"]];
  return (
    <div className="card"><h3>{title}</h3>
      <div className="bar">{rows.map(([n, v, k]) => <div key={k} className={`seg z-${k}`} style={{ width: `${pct(v, d.total)}%` }} title={`${n}: ${v}`} />)}</div>
      <table className="mini"><tbody>{rows.map(([n, v, k]) => <tr key={k}><td><Zone z={k} /></td><td className="num">{v.toLocaleString()} {unit}</td><td className="num">{pct(v, d.total)}%</td></tr>)}
        <tr><td><b>Total</b></td><td className="num"><b>{d.total.toLocaleString()}</b></td><td></td></tr></tbody></table>
    </div>
  );
}
export function FilterBar({ ctx, user, extra, action }: { ctx: Ctx; user: User; extra?: React.ReactNode; action: string }) {
  return (
    <form className="filters" action={action} method="get">
      <label>Term<select name="term" defaultValue={ctx.term?.id}>{ctx.terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <label>Period<select name="period" defaultValue={ctx.period}>{["P1", "P2", "P3"].map((p) => <option key={p}>{p}</option>)}</select></label>
      {user.role !== "SLC" ? (<>
        <label>Campus<select name="campus" defaultValue={ctx.f.campusId ?? ""}><option value="">All campuses</option>{ctx.campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
        <label>College<select name="college" defaultValue={ctx.f.collegeId ?? ""}><option value="">All colleges</option>{ctx.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </>) : <span className="chip">Scope: {ctx.campus?.code} · {ctx.college?.name}</span>}
      {extra}
      <button className="btn">Apply</button>
    </form>
  );
}
export const qs = (o: Record<string, any>) => "?" + Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
export const NoData = () => <div className="card empty">No results yet for this selection. An Admin must import and commit a grading-period file first.</div>;
export const A = Link;
