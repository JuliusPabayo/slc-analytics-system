import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { teacherRows } from "@/lib/analytics";
import { FilterBar } from "@/components/FilterBar";
import { ZoneSelect } from "@/components/FilterSelects";
import { NoData } from "@/components/NoData";
import { Alert } from "@/components/Alert";
import { TeacherTable } from "@/features/results/components/TeacherTable";

export default async function TeachersPage({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, sp);
  const rows = await teacherRows(ctx.f, { zone: sp.zone });
  return (<>
    <h1>Teacher indicators</h1>
    <FilterBar ctx={ctx} user={u} action="/teachers" extra={<ZoneSelect value={sp.zone} />} />
    <Alert>These are aggregated indicators for review and support only. They are not a rating or ranking of teaching effectiveness, and a high failure rate is not treated as a content or teaching problem. The list is alphabetical on purpose.</Alert>
    {!rows.length ? <NoData /> : <TeacherTable rows={rows} canRaise={u.role === "SLC"} term={ctx.term?.id} period={ctx.period} />}
  </>);
}
