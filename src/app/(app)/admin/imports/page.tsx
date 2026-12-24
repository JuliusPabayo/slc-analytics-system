import { requireUser } from "@/lib/auth";
import { listTerms, listCampuses, listColleges } from "@/lib/lookups";
import { Alert } from "@/components/Alert";
import { IMPORT_ROLES } from "@/features/imports/access";
import { importHistory } from "@/features/imports/queries";
import { UploadForm } from "@/features/imports/components/UploadForm";
import { ImportHistory } from "@/features/imports/components/ImportHistory";

export default async function ImportsPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser(IMPORT_ROLES);
  const [terms, campuses, colleges, rows] = await Promise.all([listTerms(), listCampuses(), listColleges(), importHistory(u)]);
  const lockedTo = u.role === "SLC" ? `${campuses.find((c) => c.id === u.campus_id)?.code} · ${colleges.find((c) => c.id === u.college_id)?.name}` : undefined;
  return (<>
    <h1>Excel imports</h1>
    <Alert tone="err">{searchParams.error}</Alert>
    <UploadForm terms={terms} campuses={campuses} lockedTo={lockedTo} />
    <ImportHistory rows={rows} />
  </>);
}
