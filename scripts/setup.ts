import "dotenv/config";
import fs from "fs";
import * as XLSX from "xlsx";
import { pool, q, q1 } from "../src/lib/db";
import { hash } from "../src/lib/auth";
import { stageImport, commitImport } from "../src/lib/importer";

const reset = process.argv.includes("--reset");
const PW = process.env.SEED_PASSWORD || "Passw0rd!";

async function benchmark() {
  const wb = XLSX.readFile("data/collated-summary.xlsx");
  const ws = wb.Sheets["DATA SUMMARY(Per School)"]; if (!ws) return;
  const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  await q("DELETE FROM benchmark_summary WHERE source='1S2627 Collated Summary'");
  const levels: [string, number][] = [["SUBJECT", 0], ["STUDENT", 6], ["TEACHER", 12]];
  let n = 0;
  for (const r of rows.slice(1)) for (const [lv, c] of levels) {
    const label = String(r[c] ?? "").trim(); const m = label.match(/^(.+?)\s+(P[123])$/);
    const v = [r[c + 1], r[c + 2], r[c + 3]].map((x) => (typeof x === "number" ? x : null));
    if (!m || v.every((x) => x === null)) continue; // skip broken #REF!/#DIV/0! cells instead of copying them
    await q("INSERT INTO benchmark_summary(source,level,school,period,gz,yz,rz) VALUES('1S2627 Collated Summary',$1,$2,$3,$4,$5,$6)", [lv, m[1], m[2], ...v]); n++;
  }
  console.log(`benchmark rows loaded: ${n}`);
}

async function main() {
  if (reset) { await q("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"); console.log("schema dropped"); }
  await q(fs.readFileSync("db/schema.sql", "utf8"));
  if (await q1("SELECT 1 FROM campus LIMIT 1")) { console.log("Database already seeded (use npm run db:reset to start over)."); await pool.end(); return; }

  // reference data derived from the supplied SIS export
  const rows: any[] = XLSX.utils.sheet_to_json(XLSX.readFile("data/2526S2M.xlsx").Sheets["Grade Deliberation Report"], { defval: null });
  const colleges = [...new Set(rows.map((r) => String(r.COLLEGE).trim()))];
  for (const c of colleges) await q("INSERT INTO college(name) VALUES($1)", [c]);
  for (const p of [...new Set(rows.map((r) => `${String(r.COLLEGE).trim()}|${String(r.COURSE).trim()}`))]) {
    const [col, prog] = p.split("|"); await q("INSERT INTO program(college_id,name) SELECT id,$2 FROM college WHERE name=$1 ON CONFLICT DO NOTHING", [col, prog]);
  }
  const campus = (await q<any>("INSERT INTO campus(code,name) VALUES('COC','PHINMA Cagayan de Oro College') RETURNING id"))[0];
  await q("INSERT INTO campus(code,name) VALUES('AU','PHINMA Araullo University'),('UPANG','PHINMA University of Pangasinan')");
  const term = (await q<any>("INSERT INTO academic_term(label,sort_order) VALUES('SY 25-26 SEM II',1) RETURNING id"))[0];
  await q("INSERT INTO academic_term(label,sort_order) VALUES('SY 26-27 SEM I',2)");
  const admin = (await q<any>("INSERT INTO app_user(email,password_hash,full_name,role) VALUES('admin@phinma.local',$1,'System Administrator','ADMIN') RETURNING id", [hash(PW)]))[0];
  await q("INSERT INTO zone_rule_set(name,effective_term_id,status,notes,created_by,approved_by) VALUES('Initial PHINMA rules (to be confirmed)',$1,'APPROVED','Student: 0/1/2+ failed subjects. Subject & teacher: 0-10 / 10.01-40 / 40.01-100 % failed. Passing mark 60 is an assumption to confirm with PHINMA.',$2,$2)", [term.id, admin.id]);
  const cite = await q1<any>("SELECT id FROM college WHERE name LIKE 'College of Information Technology%'");
  const cma = await q1<any>("SELECT id FROM college WHERE name LIKE 'College of Management%'");
  const U = "INSERT INTO app_user(email,password_hash,full_name,role,campus_id,college_id) VALUES($1,$2,$3,$4,$5,$6)";
  await q(U, ["coo@phinma.local", hash(PW), "Chief Operating Officer", "COO", null, null]);
  await q(U, ["slc.cite@phinma.local", hash(PW), "SLC – CITE (COC)", "SLC", campus.id, cite.id]);
  await q(U, ["slc.cite2@phinma.local", hash(PW), "SLC 2 – CITE (COC)", "SLC", campus.id, cite.id]);
  await q(U, ["slc.cma@phinma.local", hash(PW), "SLC – CMA (COC)", "SLC", campus.id, cma.id]);

  // load the real data through the SAME validated pipeline the Admin UI uses (one period at a time)
  const buffer = fs.readFileSync("data/2526S2M.xlsx");
  for (const period of ["P1", "P2", "P3"]) {
    const id = await stageImport({ buffer, filename: "2526S2M.xlsx", userId: admin.id, termId: term.id, campusId: campus.id, period });
    const r = await commitImport(id, { id: admin.id, email: "admin@phinma.local" });
    console.log(`${period}: batch ${id} committed ${r.inserted} grade records, snapshot run ${r.runId}`);
  }
  await benchmark();
  console.log(`\nDone. Accounts (password: ${PW}):\n  admin@phinma.local | coo@phinma.local | slc.cite@phinma.local | slc.cite2@phinma.local | slc.cma@phinma.local`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
