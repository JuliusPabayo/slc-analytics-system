import { q } from "./db";
export async function audit(user: { id: number; email: string } | null, action: string, entity?: string, entityId?: string | number, details?: any) {
  await q("INSERT INTO audit_log(user_id,user_email,action,entity,entity_id,details) VALUES($1,$2,$3,$4,$5,$6)",
    [user?.id ?? null, user?.email ?? null, action, entity ?? null, entityId != null ? String(entityId) : null, details ? JSON.stringify(details) : null]);
}
