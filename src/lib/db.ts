import { Pool, PoolClient } from "pg";
const g = globalThis as any;
export const pool: Pool = g.__pool ?? (g.__pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
export async function q<T = any>(text: string, params: any[] = [], c?: PoolClient): Promise<T[]> {
  return (await (c ?? pool).query(text, params)).rows as T[];
}
export async function q1<T = any>(text: string, params: any[] = [], c?: PoolClient): Promise<T | undefined> {
  return (await q<T>(text, params, c))[0];
}
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query("BEGIN"); const r = await fn(c); await c.query("COMMIT"); return r; }
  catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
