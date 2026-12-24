import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canAccessBatch, IMPORT_ROLES } from "@/features/imports/access";
import { importPreview } from "@/features/imports/queries";
import { ImportPreviewView } from "@/features/imports/components/ImportPreviewView";

export default async function ImportPreviewPage({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  const u = await requireUser(IMPORT_ROLES);
  const id = Number(params.id); if (!(await canAccessBatch(u, id))) notFound();
  const p = await importPreview(id); if (!p) notFound();
  return <ImportPreviewView p={p} error={searchParams.error} />;
}
