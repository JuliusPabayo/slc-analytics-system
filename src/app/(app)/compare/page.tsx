import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { campusComparison, benchmark, toLevel } from "@/features/compare/queries";
import { CampusTable } from "@/features/compare/components/CampusTable";
import { BenchmarkTable } from "@/features/compare/components/BenchmarkTable";

export default async function ComparePage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["COO"]);
  const ctx = await getCtx(u, searchParams);
  const level = toLevel(searchParams.level);
  const [rows, bench] = await Promise.all([campusComparison(ctx.term?.id), benchmark(level)]);
  return (<>
    <h1>Compare campuses</h1>
    <CampusTable rows={rows} termLabel={ctx.term?.label} />
    <BenchmarkTable rows={bench} level={level} />
  </>);
}
