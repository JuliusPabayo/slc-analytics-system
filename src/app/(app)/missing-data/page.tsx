import { requireUser } from "@/lib/auth";
import { Alert } from "@/components/Alert";
import { missingYearLevels, supplementHistory } from "@/features/missing-data/queries";
import { MissingYearLevels } from "@/features/missing-data/components/MissingYearLevels";
import { SupplementHistory } from "@/features/missing-data/components/SupplementHistory";

export default async function MissingDataPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["COO"]);
  const [rows, history] = await Promise.all([missingYearLevels(), supplementHistory()]);
  return (<>
    <h1>Missing data (COO)</h1>
    <Alert tone="err">{searchParams.error}</Alert>
    <Alert>The COO may complete missing <b>reference data</b> (here: year level of an enrollment). The value is stored <b>beside</b> the
      SIS import, which is never changed, together with who added it and why. Official grade values are never edited. Every addition is written to
      the audit log and the affected zones are recalculated; earlier snapshots keep the data they were calculated with.</Alert>
    <MissingYearLevels rows={rows} />
    <SupplementHistory rows={history} />
  </>);
}
