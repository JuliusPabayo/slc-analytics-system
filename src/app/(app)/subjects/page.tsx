import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { subjectRows } from "@/lib/analytics";
import { qs } from "@/lib/format";
import { FilterBar } from "@/components/FilterBar";
import { ZoneSelect, YearSelect } from "@/components/FilterSelects";
import { NoData } from "@/components/NoData";
import { SubjectTable } from "@/features/results/components/SubjectTable";

export default async function SubjectsPage({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, sp);
  const rows = await subjectRows(ctx.f, { zone: sp.zone, year: sp.year });
  const exportHref = `/api/export${qs({ type: "subjects", term: ctx.term?.id, period: ctx.period, campus: ctx.f.campusId, college: ctx.f.collegeId })}`;
  return (<>
    <h1>Subject results</h1>
    <FilterBar ctx={ctx} user={u} action="/subjects" extra={<><ZoneSelect value={sp.zone} /><YearSelect value={sp.year} /></>} />
    <p className="muted">Zone rule: Green 0–10% failed, Yellow 10.01–40%, Red 40.01–100%. Counts are shown with rates. <Link href={exportHref}>Export CSV</Link></p>
    {!rows.length ? <NoData /> : <SubjectTable rows={rows} canRaise={u.role === "SLC"} term={ctx.term?.id} period={ctx.period} />}
  </>);
}
