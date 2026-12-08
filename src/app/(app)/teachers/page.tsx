import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { teacherRows } from "@/lib/analytics";
import { FilterBar, Zone, NoData, qs } from "@/components/ui";

export default async function Teachers({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, searchParams);
  const rows = await teacherRows(ctx.f, { zone: searchParams.zone });
  const extra = <label>Zone<select name="zone" defaultValue={searchParams.zone ?? ""}><option value="">All</option><option value="RED">Red</option><option value="YELLOW">Yellow</option><option value="GREEN">Green</option></select></label>;
  return (<>
    <h1>Teacher indicators</h1>
    <FilterBar ctx={ctx} user={u} action="/teachers" extra={extra} />
    <div className="alert">These are aggregated indicators for review and support only. They are not a rating or ranking of teaching effectiveness, and a high failure rate is not treated as a content or teaching problem. The list is alphabetical on purpose.</div>
    {!rows.length ? <NoData /> : <div className="card tablewrap"><table><thead><tr><th>Teacher</th><th>College</th><th>Sections</th><th>Failed / graded</th><th>Failure rate</th><th>Indicator</th><th></th></tr></thead><tbody>
      {rows.map((s, i) => <tr key={i}><td>{s.full_name}</td><td>{s.college}</td><td className="num">{s.sections}</td><td className="num">{s.failed_count} / {s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td><td><Zone z={s.zone} /></td>
        <td>{u.role === "SLC" && s.zone === "RED" && <Link href={`/concerns/new${qs({ type: "TEACHER", teacher: s.teacher_id, period: ctx.period, term: ctx.term?.id })}`}>Raise for ALC support</Link>}</td></tr>)}</tbody></table></div>}
  </>);
}
