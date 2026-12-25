"use server";
/* Import actions for Admin and SLC. Public endpoints: the role and the batch's scope are re-checked in each one. */
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { commitImport, cancelImport } from "@/lib/importer";
import { canAccessBatch, IMPORT_ROLES } from "./access";

async function importer(batchId: number) {
  const me = await requireUser(IMPORT_ROLES);
  if (!(await canAccessBatch(me, batchId))) redirect("/admin/imports?error=" + encodeURIComponent("That import was not found."));
  return me;
}

export async function confirmImport(batchId: number) {
  const me = await importer(batchId);
  try { await commitImport(batchId, me); }
  catch (e: any) { redirect(`/admin/imports/${batchId}?error=${encodeURIComponent(e.message)}`); }
  redirect(`/admin/imports/${batchId}`);
}

export async function cancelPendingImport(batchId: number) {
  const me = await importer(batchId);
  await cancelImport(batchId, me);
  redirect("/admin/imports");
}
