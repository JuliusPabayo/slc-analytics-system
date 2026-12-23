import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { FilterBar } from "@/components/FilterBar";
import { NoData } from "@/components/NoData";
import { reportData } from "@/features/reports/queries";
import { ZoneCountTable, yearRows, periodRows } from "@/features/reports/components/ZoneCountTable";
import { ExportLinks } from "@/features/reports/components/ExportLinks";

const LEVELS = ["student", "subject", "teacher"] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser();
  const ctx = await getCtx(u, searchParams); const f = ctx.f;
  const d = await reportData(f);
  const k = { term: ctx.term?.id, period: ctx.period, campus: f.campusId, college: f.collegeId };
  return (<>
    <h1>Reports</h1>
    <FilterBar ctx={ctx} user={u} action="/reports" />
    <ExportLinks k={k} withNames={u.role !== "ADMIN"} />
    {!d.semester.student.length ? <NoData /> : <>
      <div className="card"><h3>Periodic report — {ctx.term?.label}, {ctx.period} {ctx.campus ? `· ${ctx.campus.code}` : "· all campuses"}</h3>
        <h4>Students by year level (counts and rates)</h4><ZoneCountTable first="Year level" rows={yearRows(d.byYear.students)} />
        <h4>Subjects by year level</h4><ZoneCountTable first="Year level" rows={yearRows(d.byYear.subjects)} /></div>
      <div className="card"><h3>Semester report — {ctx.term?.label} (P1 → P3)</h3>
        {LEVELS.map((lv) => <div key={lv}><h4>{lv[0].toUpperCase() + lv.slice(1)} level</h4><ZoneCountTable first="Period" rows={periodRows(d.semester[lv])} /></div>)}
        <p className="muted">Teacher results are indicators for review, not ratings. Percentages are always shown with their counts.</p></div>
    </>}
  </>);
}
