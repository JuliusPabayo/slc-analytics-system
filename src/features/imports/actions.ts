"use server";
/* Admin-only import actions. Public endpoints: the role is re-checked in each one. */
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { commitImport, cancelImport } from "@/lib/importer";

export async function confirmImport(batchId: number) {
  const me = await requireUser(["ADMIN"]);
  try { await commitImport(batchId, me); }
  catch (e: any) { redirect(`/admin/imports/${batchId}?error=${encodeURIComponent(e.message)}`); }
  redirect(`/admin/imports/${batchId}`);
}

export async function cancelPendingImport(batchId: number) {
  const me = await requireUser(["ADMIN"]);
  await cancelImport(batchId, me);
  redirect("/admin/imports");
}
