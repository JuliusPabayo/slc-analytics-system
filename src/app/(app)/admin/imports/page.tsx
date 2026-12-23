import { requireUser } from "@/lib/auth";
import { listTerms, listCampuses } from "@/lib/lookups";
import { Alert } from "@/components/Alert";
import { importHistory } from "@/features/imports/queries";
import { UploadForm } from "@/features/imports/components/UploadForm";
import { ImportHistory } from "@/features/imports/components/ImportHistory";

export default async function ImportsPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const [terms, campuses, rows] = await Promise.all([listTerms(), listCampuses(), importHistory()]);
  return (<>
    <h1>Excel imports</h1>
    <Alert tone="err">{searchParams.error}</Alert>
    <UploadForm terms={terms} campuses={campuses} />
    <ImportHistory rows={rows} />
  </>);
}
