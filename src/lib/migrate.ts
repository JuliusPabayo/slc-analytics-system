import fs from "fs";
import path from "path";
import { q, tx } from "./db";

/**
 * Creates the baseline schema (db/schema.sql, idempotent) and then applies db/migrations/NNN_name.sql in name order,
 * once each, each in its own transaction, recorded in schema_migrations. Returns the migrations applied now.
 */
export async function applySchema(root = process.cwd()): Promise<string[]> {
  await q(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
  await q("CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const done = new Set((await q<any>("SELECT filename FROM schema_migrations")).map((r) => r.filename));
  const dir = path.join(root, "db", "migrations");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort() : [];
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    await tx(async (c) => {
      await c.query(fs.readFileSync(path.join(dir, f), "utf8"));
      await c.query("INSERT INTO schema_migrations(filename) VALUES($1)", [f]);
    });
    applied.push(f);
  }
  return applied;
}
