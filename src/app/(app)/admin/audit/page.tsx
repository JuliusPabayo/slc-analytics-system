import { requireUser } from "@/lib/auth";
import { FilterForm } from "@/components/FilterForm";
import { searchAudit } from "@/features/audit/queries";
import { AuditTable } from "@/features/audit/components/AuditTable";

export default async function AuditPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const rows = await searchAudit(searchParams.s);
  return (<>
    <h1>Audit log</h1>
    <FilterForm><label>Search action or user<input name="s" defaultValue={searchParams.s ?? ""} /></label><button className="btn">Search</button></FilterForm>
    <AuditTable rows={rows} />
  </>);
}
