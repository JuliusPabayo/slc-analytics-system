import { requireUser } from "@/lib/auth";
import { listTerms, listCampuses } from "@/lib/lookups";
import { Alert } from "@/components/Alert";
import { listRuleSets, currentRuns } from "@/features/rules/queries";
import { RuleSetTable } from "@/features/rules/components/RuleSetTable";
import { RuleSetForm } from "@/features/rules/components/RuleSetForm";
import { RecalculateForm, SnapshotRunTable } from "@/features/rules/components/SnapshotRuns";

export default async function RulesPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const [rules, terms, campuses, runs] = await Promise.all([listRuleSets(), listTerms(), listCampuses(), currentRuns()]);
  return (<>
    <h1>Zone rule sets</h1>
    <Alert tone="ok">{searchParams.msg}</Alert>
    <Alert tone="err">{searchParams.error}</Alert>
    <p className="muted">Thresholds are configurable and tied to an effective term. The rule set in force for a term is the latest <b>approved</b> set whose effective term is not later than it. Existing snapshots keep the rule set they were computed with. Initial values must still be confirmed with PHINMA.</p>
    <RuleSetTable rules={rules} />
    <RuleSetForm terms={terms} />
    <RecalculateForm terms={terms} campuses={campuses} />
    <SnapshotRunTable runs={runs} />
  </>);
}
