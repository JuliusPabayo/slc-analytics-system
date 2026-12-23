import { q } from "@/lib/db";

/** Latest 300 audit entries, optionally filtered by action or user e-mail. */
export const searchAudit = (s?: string) =>
  q<any>(`SELECT * FROM audit_log WHERE ($1::text IS NULL OR action ILIKE '%'||$1||'%' OR user_email ILIKE '%'||$1||'%') ORDER BY id DESC LIMIT 300`, [s || null]);
