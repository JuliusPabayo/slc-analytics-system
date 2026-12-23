import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { studentRows } from "@/lib/analytics";
import { qs } from "@/lib/format";
import { FilterBar } from "@/components/FilterBar";
import { ZoneSelect, YearSelect } from "@/components/FilterSelects";
import { NoData } from "@/components/NoData";
import { StudentTable } from "@/features/results/components/StudentTable";

export default async function StudentsPage({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, sp);
  const rows = await studentRows(ctx.f, { zone: sp.zone, search: sp.search, year: sp.year });
  const exportHref = `/api/export${qs({ type: "students", term: ctx.term?.id, period: ctx.period, campus: ctx.f.campusId, college: ctx.f.collegeId, zone: sp.zone })}`;
  return (<>
    <h1>Student results</h1>
    <FilterBar ctx={ctx} user={u} action="/students" extra={<>
      <ZoneSelect value={sp.zone} /><YearSelect value={sp.year} />
      <label>Search<input name="search" defaultValue={sp.search ?? ""} placeholder="name or ID" /></label></>} />
    <p className="muted">Zone rule: Green = 0 failed subjects, Yellow = 1, Red = 2 or more (from the active rule set). Showing up to 300 rows. <Link href={exportHref}>Export CSV</Link></p>
    {!rows.length ? <NoData /> : <StudentTable rows={rows} />}
  </>);
}
