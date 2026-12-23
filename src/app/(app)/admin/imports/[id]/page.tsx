import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { importPreview } from "@/features/imports/queries";
import { ImportPreviewView } from "@/features/imports/components/ImportPreviewView";

export default async function ImportPreviewPage({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const p = await importPreview(id); if (!p) notFound();
  return <ImportPreviewView p={p} error={searchParams.error} />;
}
