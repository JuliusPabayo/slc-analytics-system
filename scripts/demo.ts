/**
 * Dummy data for demos: 5 semesters of INVENTED students, teachers and grades in the client's 24-column layout.
 *
 *   npm run db:demo    writes data_samples/DUMMY-*.xlsx, then rebuilds the separate database "slc_demo" from them
 *   npm run dev:demo   runs the app on "slc_demo" at http://localhost:3001
 *
 * It only ever wipes the database named slc_demo, on the same server as DATABASE_URL; your normal database is not touched.
 * The numbers are random (same seed = same files). They show how the system works, not how real students perform.
 */
import "dotenv/config";
import { spawn } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Client } from "pg";
import * as XLSX from "xlsx";

const DEMO_DB = "slc_demo";
if (!process.env.DATABASE_URL) { console.error("Set DATABASE_URL in .env first."); process.exit(1); }
const serverUrl = process.env.DATABASE_URL;
const demo = new URL(serverUrl); demo.pathname = "/" + DEMO_DB;
process.env.DATABASE_URL = demo.toString(); // before lib/db is loaded (see main)
process.env.UPLOAD_DIR = path.join(process.cwd(), "storage", "uploads", "demo");

const TERMS = [[24, 1], [24, 2], [25, 1], [25, 2], [26, 1]].map(([y, s]) => ({ y, s, label: `SY ${y}-${y + 1} SEM ${s === 1 ? "I" : "II"}`, file: `DUMMY-${y}${y + 1}S${s}.xlsx` }));
const PROGRAMS = [
  { key: "IT", program: "Bachelor of Science in Information Technology", college: "College of Information Technology Education", slc: "slc.cite@phinma.local" },
  { key: "AC", program: "Bachelor of Science in Accountancy", college: "College of Management and Accountancy", slc: "slc.cma@phinma.local" },
  { key: "ED", program: "Bachelor of Elementary Education", college: "College of Education", slc: "slc.coed@phinma.local" },
];
const INTAKE = 60, SUBJECTS = 6, SECTION_SIZE = 30, TEACHERS = 8, PASSING = 60;

// seeded random numbers, so every run gives the same files
let seed = 20261225;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const normal = (sd: number) => sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const pad = (n: number, w: number) => String(n).padStart(w, "0");
const score = (v: number) => Math.round(Math.min(100, Math.max(20, v)) * 100) / 100;
const gradeOf = (p3: number) => (p3 < PASSING ? 4 : [[95, 1], [90, 1.25], [85, 1.5], [80, 1.75], [75, 2], [70, 2.25], [66, 2.5], [63, 2.75], [0, 3]].find(([min]) => p3 >= min)![1]);

type Student = { id: string; name: string; gender: string; p: (typeof PROGRAMS)[number]; entry: number; ability: number; drift: number; active: boolean };

function generate() {
  const students: Student[] = [];
  for (const p of PROGRAMS) for (let entry = 21; entry <= 26; entry++) for (let i = 0; i < INTAKE; i++) {
    const n = students.length + 1;
    students.push({ id: `DEMO-${pad(n, 5)}`, name: `SAMPLE, STUDENT ${pad(n, 5)}`, gender: rnd() < 0.55 ? "Male" : "Female", p, entry, ability: normal(9), drift: normal(1.5), active: true });
  }
  const difficulty = new Map<string, number>();
  return TERMS.map((t) => {
    const rows: Record<string, any>[] = [];
    for (const p of PROGRAMS) for (let year = 1; year <= 4; year++) {
      const group = students.filter((s) => s.active && s.p === p && t.y - s.entry + 1 === year);
      group.forEach((s, i) => {
        const sec = Math.floor(i / SECTION_SIZE) + 1, section = `${p.key}${year}-${sec}`;
        const add = (code: string, title: string, units: number, teacher: string, ssp: boolean, easy: number) => {
          const level = 79 + s.ability - easy + normal(5);
          const v: any[] = [level + normal(4) - 1, level + normal(4) - 1.5, level + normal(4) + 2].map(score);
          let grade: any = gradeOf(v[2]), remarks = v[2] < PASSING ? "FAILED" : "Passed";
          const x = rnd(); // a few special values, as in the real export
          if (x < 0.01) { v[2] = "INC"; grade = "INC"; remarks = "INCOMPLETE"; }
          else if (x < 0.02) { v[2] = 0; grade = "NC"; remarks = "NO CREDIT"; }
          else if (x < 0.035) v[0] = "NA"; else if (x < 0.038) v[1] = "ABS";
          rows.push({ SESSION: t.label, COLLEGE: p.college, COURSE: p.program, "STUDENT ID": `'${s.id}`, NAME: s.name, SEMESTER: `Y${year}S${t.s}`, "YEAR LEVEL": `YEAR ${year}`,
            CODE: code, "SUBJECT NAME": title, "SUBJECT TYPE": "Lecture", UNITS: units, SECTION: section, TEACHER: teacher,
            "SSP SECTION": ssp ? `SSP-${section}` : "-", "SSP ADVISER": ssp ? `ADVISER, SAMPLE ${p.key}${year}` : "-", MODALITY: "FLEX", "ENLISTMENT MODE": "Regular",
            "ADMISSION TYPE": "Regular", GENDER: s.gender, P3: v[2], P1: v[0], P2: v[1], GRADE: grade, REMARKS: remarks });
        };
        for (let k = 1; k <= SUBJECTS; k++) {
          const code = `${p.key} ${year}${t.s}${k}`;
          if (!difficulty.has(code)) difficulty.set(code, normal(6));
          add(code, `SAMPLE SUBJECT ${code}`, 3, `TEACHER, SAMPLE ${p.key}${pad(((year * 5 + k * 3 + sec) % TEACHERS) + 1, 2)}`, false, difficulty.get(code)!);
        }
        add(`SSP ${year}${t.s}`, `STUDENT SUCCESS PROGRAM ${year}${t.s}`, 1, `ADVISER, SAMPLE ${p.key}${year}`, true, -10);
      });
    }
    // between semesters: each student slowly improves or slips, and some leave (weaker students more often)
    for (const s of students) if (t.y >= s.entry) { s.ability += s.drift + normal(1.5); if (rnd() < (s.ability < -10 ? 0.12 : 0.03)) s.active = false; }
    return { ...t, rows };
  });
}

async function build() {
  const { CLIENT_TEMPLATE, stageImport, commitImport } = await import("../src/lib/importer");
  const { pool, q, q1 } = await import("../src/lib/db");
  const { applySchema } = await import("../src/lib/migrate");
  const { verifySnapshot } = await import("../src/lib/analytics");
  const { hash } = await import("../src/lib/auth");

  const server = new Client({ connectionString: serverUrl }); await server.connect();
  if (!(await server.query("SELECT 1 FROM pg_database WHERE datname=$1", [DEMO_DB])).rowCount) await server.query(`CREATE DATABASE ${DEMO_DB}`);
  await server.end();
  const name = (await q1<any>("SELECT current_database() n"))!.n;
  if (name !== DEMO_DB) throw new Error(`Refusing to wipe "${name}": this script only rebuilds ${DEMO_DB}.`);
  await q("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await applySchema();

  const campus = (await q1<any>("INSERT INTO campus(code,name) VALUES('COC','PHINMA Cagayan de Oro College') RETURNING id"))!.id;
  const pw = hash(process.env.SEED_PASSWORD || "Passw0rd!");
  const user = async (email: string, full: string, role: string, camp: number | null, college: number | null) =>
    (await q1<any>("INSERT INTO app_user(email,password_hash,full_name,role,campus_id,college_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id, email", [email, pw, full, role, camp, college]))!;
  const admin = await user("admin@phinma.local", "System Administrator (demo)", "ADMIN", null, null);
  await user("coo@phinma.local", "Chief Operating Officer (demo)", "COO", null, null);
  for (const p of PROGRAMS) {
    const c = (await q1<any>("INSERT INTO college(name) VALUES($1) RETURNING id", [p.college]))!.id;
    await q("INSERT INTO program(college_id,name) VALUES($1,$2)", [c, p.program]);
    await user(p.slc, `SLC – ${p.key} (demo)`, "SLC", campus, c);
  }
  const terms: number[] = [];
  for (const [i, t] of TERMS.entries()) terms.push((await q1<any>("INSERT INTO academic_term(label,sort_order) VALUES($1,$2) RETURNING id", [t.label, i + 1]))!.id);
  await q("INSERT INTO zone_rule_set(name,effective_term_id,status,notes,created_by,approved_by) VALUES('Demo rules',$1,'APPROVED','Dummy data only',$2,$2)", [terms[0], admin.id]);

  fs.mkdirSync("data_samples", { recursive: true });
  for (const [i, t] of generate().entries()) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(t.rows, { header: [...CLIENT_TEMPLATE] }), "Grade Deliberation Report");
    const buffer: Buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx", compression: true });
    fs.writeFileSync(path.join("data_samples", t.file), buffer);
    for (const period of ["P1", "P2", "P3"]) {
      const id = await stageImport({ buffer, filename: t.file, userId: admin.id, termId: terms[i], campusId: campus, period });
      const r = await commitImport(id, admin);
      if (r.inserted !== t.rows.length) throw new Error(`${t.file} ${period}: ${r.inserted} of ${t.rows.length} rows were imported`);
      if (!(await verifySnapshot(r.runId)).ok) throw new Error(`${t.file} ${period}: zones do not match the grades`);
      const z = (await q1<any>("SELECT count(*)::int n, count(*) FILTER (WHERE zone='GREEN')::int g, count(*) FILTER (WHERE zone='YELLOW')::int y, count(*) FILTER (WHERE zone='RED')::int r FROM student_zone_snapshot WHERE run_id=$1", [r.runId]))!;
      console.log(`${t.label} ${period}: ${t.rows.length} rows, ${z.n} students (green ${z.g}, yellow ${z.y}, red ${z.r})`);
    }
  }
  await pool.end();
  console.log(`\nDone. Files: data_samples/DUMMY-*.xlsx. Start the demo with: npm run dev:demo (http://localhost:3001)`);
}

/** Runs beside a normal `npm run dev`: own port, own build folder, and own signing key so a demo login is not valid on the normal app. */
function dev() {
  const AUTH_SECRET = process.env.AUTH_SECRET && crypto.createHash("sha256").update(`demo|${process.env.AUTH_SECRET}`).digest("hex");
  spawn("npx", ["next", "dev", "-p", "3001"], { stdio: "inherit", env: { ...process.env, AUTH_SECRET, NEXT_DIST_DIR: ".next-demo" } }).on("exit", (c) => process.exit(c ?? 0));
}

if (process.argv.includes("--dev")) dev();
else build().catch((e) => { console.error(e); process.exit(1); });
