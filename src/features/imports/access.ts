import { q1 } from "@/lib/db";
import { inScope } from "@/lib/ctx";
import type { Role, User } from "@/lib/auth";

/** Admin imports for any campus and every college; an SLC only for their own campus + college. The COO does not import. */
export const IMPORT_ROLES: Role[] = ["ADMIN", "SLC"];

/**
 * May this user open, confirm or cancel this import? An SLC may only reach imports limited to their own campus + college,
 * so Admin imports (college_id NULL, may contain other colleges) stay hidden from them.
 */
export async function canAccessBatch(u: User, batchId: number) {
  if (!IMPORT_ROLES.includes(u.role) || !Number.isInteger(batchId)) return false;
  const b = await q1<any>("SELECT campus_id, college_id FROM import_batch WHERE id=$1", [batchId]);
  return !!b && inScope(u, b);
}
