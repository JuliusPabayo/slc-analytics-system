import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { q } from "@/lib/db";
import { pct } from "@/lib/analytics";

export default async function Compare({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["COO"]);
  const ctx = await getCtx(u, searchParams);
  const live = await q<any>(`SELECT cp.code campus, r.period, count(*)::int total, count(*) FILTER (WHERE zone='GREEN')::int g, count(*) FILTER (WHERE zone='YELLOW')::int y, count(*) FILTER (WHERE zone='RED')::int r
    FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id JOIN campus cp ON cp.id=r.campus_id WHERE r.term_id=$1 GROUP BY 1,2 ORDER BY 1,2`, [ctx.term?.id]);
  const liveSub = await q<any>(`SELECT cp.code campus, r.period, count(*)::int total, count(*) FILTER (WHERE zone='RED')::int r FROM subject_result_snapshot z JOIN current_run r ON r.id=z.run_id JOIN campus cp ON cp.id=r.campus_id WHERE r.term_id=$1 GROUP BY 1,2`, [ctx.term?.id]);
  const bench = await q<any>("SELECT * FROM benchmark_summary WHERE level=$1 ORDER BY school, period", [searchParams.level === "SUBJECT" || searchParams.level === "TEACHER" ? searchParams.level : "STUDENT"]);
  const lv = searchParams.level === "SUBJECT" || searchParams.level === "TEACHER" ? searchParams.level : "STUDENT";
  const P = (v: any) => (v === null ? "—" : (Number(v) * 100).toFixed(1) + "%");
  return (<>
    <h1>Compare campuses</h1>
    <div className="card tablewrap"><h3>System-computed results — {ctx.term?.label}</h3>
      <p className="muted">Counts and rates use the same definitions and denominators for every campus. Only campuses with imported data appear.</p>
      <table><thead><tr><th>Campus</th><th>Period</th><th>Students (n)</th><th>Green</th><th>Yellow</th><th>Red</th><th>Subject groups in Red</th></tr></thead><tbody>
        {live.map((r, i) => { const s = liveSub.find((x) => x.campus === r.campus && x.period === r.period); return <tr key={i}><td>{r.campus}</td><td>{r.period}</td><td className="num">{r.total}</td><td className="num">{r.g} ({pct(r.g, r.total)}%)</td><td className="num">{r.y} ({pct(r.y, r.total)}%)</td><td className="num">{r.r} ({pct(r.r, r.total)}%)</td><td className="num">{s?.r ?? 0}/{s?.total ?? 0} ({pct(s?.r ?? 0, s?.total ?? 0)}%)</td></tr>; })}
        {!live.length && <tr><td colSpan={7} className="muted">No data.</td></tr>}</tbody></table></div>
    <div className="card tablewrap"><h3>Network benchmark — 1S 2026-27 collated summary workbook (rates only)</h3>
      <form method="get" className="filters"><label>Level<select name="level" defaultValue={lv}><option value="STUDENT">Student</option><option value="SUBJECT">Subject</option><option value="TEACHER">Teacher</option></select></label><button className="btn">Show</button></form>
      <p className="muted">Imported from the supplied workbook as read-only reference. Cells that were #REF! / #DIV/0! in the spreadsheet were skipped, not reproduced; counts are not available in that workbook.</p>
      <table><thead><tr><th>School</th><th>Period</th><th>Green</th><th>Yellow</th><th>Red</th></tr></thead><tbody>{bench.map((b) => <tr key={b.id}><td>{b.school}</td><td>{b.period}</td><td className="num">{P(b.gz)}</td><td className="num">{P(b.yz)}</td><td className="num">{P(b.rz)}</td></tr>)}</tbody></table></div>
  </>);
}
