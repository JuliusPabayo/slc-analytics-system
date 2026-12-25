import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadConcern, canSeeRestricted } from "@/features/concerns/access";
import { concernDetail } from "@/features/concerns/queries";
import { ConcernHeader } from "@/features/concerns/components/ConcernHeader";
import { DeliberationSection } from "@/features/concerns/components/DeliberationSection";
import { InterventionSection } from "@/features/concerns/components/InterventionSection";
import { ReferralSection } from "@/features/concerns/components/ReferralSection";
import { CloseConcernForm } from "@/features/concerns/components/CloseConcernForm";

export default async function ConcernPage({ params }: { params: { id: string } }) {
  const u = await requireUser(["SLC", "COO"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const c = await loadConcern(id, u); // redirects if the concern is outside the user's scope
  const d = await concernDetail(c);
  const canWrite = u.role === "SLC", canAdd = canWrite && c.status !== "CLOSED";
  return (<>
    <ConcernHeader c={c} targetLabel={d.targetLabel} canWrite={canWrite} />
    <DeliberationSection concernId={id} rows={d.deliberations} canAdd={canAdd} />
    <InterventionSection concernId={id} interventions={d.interventions} followUps={d.followUps} canWrite={canWrite} canAdd={canAdd} />
    <ReferralSection concernId={id} rows={d.referrals} canWrite={canWrite} canAdd={canAdd} showRestricted={canSeeRestricted(u)} ssp={d.ssp} />
    {canAdd && <CloseConcernForm concernId={id} />}
  </>);
}
