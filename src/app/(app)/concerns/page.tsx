import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Alert } from "@/components/Alert";
import { FilterForm } from "@/components/FilterForm";
import { listConcerns } from "@/features/concerns/queries";
import { CONCERN_STATUSES } from "@/features/concerns/constants";
import { ConcernTable } from "@/features/concerns/components/ConcernTable";

export default async function ConcernsPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const rows = await listConcerns(u, searchParams.status);
  return (<>
    <h1>{u.role === "SLC" ? "Concerns & deliberation" : "Concerns (monitoring)"}</h1>
    <Alert tone="err">{searchParams.denied && "That record is outside your access."}</Alert>
    <FilterForm>
      <label>Status<select name="status" defaultValue={searchParams.status ?? ""}><option value="">All</option>{CONCERN_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <button className="btn">Filter</button>
      {u.role === "SLC" && <Link className="btn primary" href="/concerns/new?type=GENERAL">+ New concern</Link>}
    </FilterForm>
    <ConcernTable rows={rows} />
  </>);
}
