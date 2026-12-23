import { requireUser } from "@/lib/auth";
import { FilterForm } from "@/components/FilterForm";
import { canSeeRestricted } from "@/features/concerns/access";
import { listReferrals } from "@/features/concerns/queries";
import { DESTINATIONS, REFERRAL_STATUSES } from "@/features/concerns/constants";
import { ReferralTable } from "@/features/concerns/components/ReferralTable";

export default async function ReferralsPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(["SLC", "COO"]);
  const rows = await listReferrals(u, { dest: searchParams.dest, status: searchParams.status });
  return (<>
    <h1>Referral tracking</h1>
    <FilterForm>
      <label>Destination<select name="dest" defaultValue={searchParams.dest ?? ""}><option value="">All</option>{Object.keys(DESTINATIONS).map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
      <label>Status<select name="status" defaultValue={searchParams.status ?? ""}><option value="">All</option>{REFERRAL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <button className="btn">Filter</button>
    </FilterForm>
    <ReferralTable rows={rows} showRestricted={canSeeRestricted(u)} />
  </>);
}
