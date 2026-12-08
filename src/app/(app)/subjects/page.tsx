import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { subjectRows } from "@/lib/analytics";
import { FilterBar, Zone, NoData, qs } from "@/components/ui";

export default async function Subjects({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, searchParams);
  const rows = await subjectRows(ctx.f, { zone: searchParams.zone, year: searchParams.year });
  const extra = (<>
    <label>Zone<select name="zone" defaultValue={searchParams.zone ?? ""}><option value="">All</option><option value="RED">Red</option><option value="YELLOW">Yellow</option><option value="GREEN">Green</option></select></label>
    <label>Year<select name="year" defaultValue={searchParams.year ?? ""}><option value="">All</option>{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}</select></label></>);
  return (<>
    <h1>Subject results</h1>
    <FilterBar ctx={ctx} user={u} action="/subjects" extra={extra} />
    <p className="muted">Zone rule: Green 0–10% failed, Yellow 10.01–40%, Red 40.01–100%. Counts are shown with rates. <Link href={`/api/export${qs({ type: "subjects", term: ctx.term?.id, period: ctx.period, campus: ctx.f.campusId, college: ctx.f.collegeId })}`}>Export CSV</Link></p>
    {!rows.length ? <NoData /> : <div className="card tablewrap"><table><thead><tr><th>Code</th><th>Subject</th><th>Year</th><th>Failed / graded</th><th>Failure rate</th><th>Zone</th><th></th></tr></thead><tbody>
      {rows.map((s, i) => <tr key={i}><td>{s.code}</td><td>{s.title}</td><td>{s.year_level ?? "—"}</td><td className="num">{s.failed_count} / {s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td><td><Zone z={s.zone} /></td>
        <td>{u.role === "SLC" && s.zone !== "GREEN" && <Link href={`/concerns/new${qs({ type: "SUBJECT", course: s.course_id, period: ctx.period, term: ctx.term?.id })}`}>Raise concern</Link>}</td></tr>)}</tbody></table></div>}
  </>);
}
