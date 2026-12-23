import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { FilterBar } from "@/components/FilterBar";
import { NoData } from "@/components/NoData";
import { Alert } from "@/components/Alert";
import { dashboardData } from "@/features/dashboard/queries";
import { Dashboard } from "@/features/dashboard/components/Dashboard";

export default async function DashboardPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser();
  const ctx = await getCtx(u, searchParams); const f = ctx.f;
  const d = await dashboardData(u, f);
  const keep = { term: ctx.term?.id, period: ctx.period, campus: f.campusId, college: f.collegeId };
  return (<>
    <h1>Dashboard</h1>
    <Alert tone="err">{searchParams.denied && "You do not have access to that page."}</Alert>
    <FilterBar ctx={ctx} user={u} action="/" />
    {!d.subjects.total ? <NoData /> : <Dashboard d={d} period={ctx.period} showNames={u.role !== "ADMIN"} keep={keep} />}
  </>);
}
