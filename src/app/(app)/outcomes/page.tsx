import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { studentMovement, pct } from "@/lib/analytics";
import { q1 } from "@/lib/db";
import { FilterBar, Zone, NoData } from "@/components/ui";

const rank: any = { GREEN: 0, YELLOW: 1, RED: 2 };
export default async function Outcomes({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, searchParams);
  const rows = await studentMovement(ctx.f);
  const last = (r: any) => r.p3 ?? r.p2 ?? r.p1;
  const atRisk = rows.filter((r) => r.p1 && r.p1 !== "GREEN");
  const out = atRisk.filter((r) => last(r) && rank[last(r)] < rank[r.p1]);
  const worse = rows.filter((r) => r.p1 && last(r) && rank[last(r)] > rank[r.p1]);
  const outRed = rows.filter((r) => r.p1 === "RED" && last(r) !== "RED").length, red1 = rows.filter((r) => r.p1 === "RED").length;
  const iv = await q1<any>(`SELECT count(*)::int total, count(*) FILTER (WHERE i.status='DONE')::int done FROM intervention i JOIN concern c ON c.id=i.concern_id
    WHERE ($1::int IS NULL OR c.campus_id=$1) AND ($2::int IS NULL OR c.college_id=$2)`, [ctx.f.campusId, ctx.f.collegeId]);
  const cl = await q1<any>(`SELECT count(*)::int total, count(*) FILTER (WHERE status='CLOSED')::int closed FROM concern WHERE ($1::int IS NULL OR campus_id=$1) AND ($2::int IS NULL OR college_id=$2)`, [ctx.f.campusId, ctx.f.collegeId]);
  const shown = [...out.slice(0, 15)];
  return (<>
    <h1>Outcome review</h1>
    <form className="filters" method="get"><label>Term<select name="term" defaultValue={ctx.term?.id}>{ctx.terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      {u.role === "SLC" ? <span className="chip">Scope: {ctx.campus?.code} · {ctx.college?.name}</span> : <><label>Campus<select name="campus" defaultValue={ctx.f.campusId ?? ""}><option value="">All</option>{ctx.campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
        <label>College<select name="college" defaultValue={ctx.f.collegeId ?? ""}><option value="">All</option>{ctx.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}<button className="btn">Apply</button></form>
    {!rows.length ? <NoData /> : <>
      <div className="stats">
        <div className="stat"><div className="stat-v">{out.length}</div><div className="stat-l">Moved to a better zone</div><div className="stat-s">of {atRisk.length} Yellow/Red at P1 ({pct(out.length, atRisk.length)}%)</div></div>
        <div className="stat"><div className="stat-v">{outRed}</div><div className="stat-l">Moved out of Red</div><div className="stat-s">of {red1} Red at P1 ({pct(outRed, red1)}%)</div></div>
        <div className="stat red"><div className="stat-v">{worse.length}</div><div className="stat-l">Moved to a worse zone</div><div className="stat-s">P1 → latest period</div></div>
        <div className="stat"><div className="stat-v">{iv?.done ?? 0}/{iv?.total ?? 0}</div><div className="stat-l">Interventions completed</div><div className="stat-s">{pct(iv?.done ?? 0, iv?.total ?? 0)}%</div></div>
        <div className="stat"><div className="stat-v">{cl?.closed ?? 0}/{cl?.total ?? 0}</div><div className="stat-l">Concerns closed</div></div>
      </div>
      <p className="muted">Zones are signals only: improvement is reviewed together with the interventions recorded in the concerns module.</p>
      <div className="card tablewrap"><h3>Students who improved (first 15)</h3><table><thead><tr><th>Student</th><th>P1</th><th>P2</th><th>P3</th></tr></thead><tbody>
        {shown.map((r) => <tr key={r.id}><td><Link href={`/students/${r.id}`}>{r.full_name}</Link></td><td>{r.p1 && <Zone z={r.p1} />} <span className="muted">({r.f1})</span></td><td>{r.p2 && <Zone z={r.p2} />} <span className="muted">({r.f2 ?? ""})</span></td><td>{r.p3 && <Zone z={r.p3} />} <span className="muted">({r.f3 ?? ""})</span></td></tr>)}</tbody></table></div></>}
  </>);
}
