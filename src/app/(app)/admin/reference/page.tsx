import { requireUser } from "@/lib/auth";
import { referenceData } from "@/features/reference/queries";
import { ReferenceLists } from "@/features/reference/components/ReferenceLists";

export default async function ReferencePage() {
  await requireUser(["ADMIN"]);
  const d = await referenceData();
  return (<>
    <h1>Reference data</h1>
    <p className="muted">Imports are rejected when a college, program or term in the file is not defined here (mapping validation). A college is the unit an SLC is assigned to.</p>
    <ReferenceLists {...d} />
  </>);
}
