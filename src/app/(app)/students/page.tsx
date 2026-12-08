import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { studentRows } from "@/lib/analytics";
import { FilterBar, Zone, NoData, qs } from "@/components/ui";

export default async function Students({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, searchParams);
  const rows = await studentRows(ctx.f, { zone: searchParams.zone, search: searchParams.search, year: searchParams.year });
  const extra = (<>
    <label>Zone<select name="zone" defaultValue={searchParams.zone ?? ""}><option value="">All</option><option value="RED">Red</option><option value="YELLOW">Yellow</option><option value="GREEN">Green</option></select></label>
    <label>Year<select name="year" defaultValue={searchParams.year ?? ""}><option value="">All</option>{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}</select></label>
    <label>Search<input name="search" defaultValue={searchParams.search ?? ""} placeholder="name or ID" /></label></>);
  return (<>
    <h1>Student results</h1>
    <FilterBar ctx={ctx} user={u} action="/students" extra={extra} />
    <p className="muted">Zone rule: Green = 0 failed subjects, Yellow = 1, Red = 2 or more (from the active rule set). Showing up to 300 rows. <Link href={`/api/export${qs({ type: "students", term: ctx.term?.id, period: ctx.period, campus: ctx.f.campusId, college: ctx.f.collegeId, zone: searchParams.zone })}`}>Export CSV</Link></p>
    {!rows.length ? <NoData /> : <div className="card tablewrap"><table><thead><tr><th>Student ID</th><th>Name</th><th>College</th><th>Year</th><th>Failed / graded</th><th>Zone</th></tr></thead><tbody>
      {rows.map((s) => <tr key={s.id}><td>{s.student_no}</td><td><Link href={`/students/${s.id}`}>{s.full_name}</Link></td><td>{s.college}</td><td>{s.year_level ?? "—"}</td><td className="num">{s.failed_count} / {s.graded_count}</td><td><Zone z={s.zone} /></td></tr>)}</tbody></table></div>}
  </>);
}
