import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { FilterBar } from "@/components/FilterBar";
import { NoData } from "@/components/NoData";
import { outcomeData } from "@/features/outcomes/queries";
import { OutcomeSummary } from "@/features/outcomes/components/OutcomeSummary";

export default async function OutcomesPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const ctx = await getCtx(u, searchParams);
  const d = await outcomeData(ctx.f);
  return (<>
    <h1>Outcome review</h1>
    <FilterBar ctx={ctx} user={u} action="/outcomes" showPeriod={false} />
    {!d.hasData ? <NoData /> : <OutcomeSummary d={d} />}
  </>);
}
