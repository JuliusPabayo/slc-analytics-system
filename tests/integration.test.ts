/**
 * Integration tests against a real PostgreSQL database. They WIPE the database they are given, so point
 * TEST_DATABASE_URL at a throwaway database, never at real data:
 *
 *   createdb slc_test
 *   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/slc_test npm test
 *
 * Without TEST_DATABASE_URL this file is skipped. Numbers in [brackets] are the paper's functional test cases (Appendix F).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import * as XLSX from "xlsx";

const URL = process.env.TEST_DATABASE_URL;
const T = "SY TEST SEM I", T2 = "SY TEST SEM II";

// modules are loaded after DATABASE_URL is pointed at the test database
let db: typeof import("@/lib/db"), analytics: typeof import("@/lib/analytics"), importer: typeof import("@/lib/importer");
let concerns: typeof import("@/features/concerns/access"), migrate: typeof import("@/lib/migrate");
let admin: { id: number; email: string };
const ids: Record<string, number> = {};

type Row = { student: string; code: string; score: number | string | null; college?: string; year?: string; teacher?: string; session?: string };
function workbook(rows: Row[], period = "P1"): Buffer {
  const data = rows.map((r) => ({
    SESSION: r.session ?? T, COLLEGE: r.college ?? "College A", COURSE: r.college === "College B" ? "Program B" : "Program A",
    "STUDENT ID": `'${r.student}`, NAME: `STUDENT ${r.student}`, SEMESTER: "Y1S1", "YEAR LEVEL": r.year ?? "YEAR 1",
    CODE: r.code, "SUBJECT NAME": `SUBJECT ${r.code}`, "SUBJECT TYPE": "Lecture", UNITS: 3, SECTION: "SEC-1",
    TEACHER: r.teacher ?? `TEACHER ${r.code}`, P1: null, P2: null, P3: null, [period]: r.score, GRADE: "", REMARKS: "",
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Grade Deliberation Report");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}
const stage = (rows: Row[], o: { period?: string; campus?: string; term?: string } = {}) =>
  importer.stageImport({ buffer: workbook(rows, o.period ?? "P1"), filename: "test.xlsx", userId: admin.id,
    termId: ids[o.term ?? T], campusId: ids[o.campus ?? "T1"], period: o.period ?? "P1" });
const load = async (rows: Row[], o: { period?: string; campus?: string; term?: string } = {}) => importer.commitImport(await stage(rows, o), admin);

const st = (n: number) => `ST${String(n).padStart(2, "0")}`;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const FAIL = 59.99, PASS = 60; // passing mark 60: exactly 60 passes, 59.99 fails

describe.skipIf(!URL)("database integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = URL;
    process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "slc-test-uploads-"));
    db = await import("@/lib/db"); analytics = await import("@/lib/analytics"); importer = await import("@/lib/importer");
    concerns = await import("@/features/concerns/access"); migrate = await import("@/lib/migrate");
    await db.q("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrate.applySchema();
    for (const c of ["T1", "T2"]) ids[c] = (await db.q1<any>("INSERT INTO campus(code,name) VALUES($1,$1) RETURNING id", [c]))!.id;
    for (const c of ["College A", "College B"]) ids[c] = (await db.q1<any>("INSERT INTO college(name) VALUES($1) RETURNING id", [c]))!.id;
    await db.q("INSERT INTO program(college_id,name) VALUES($1,'Program A'),($2,'Program B')", [ids["College A"], ids["College B"]]);
    ids[T] = (await db.q1<any>("INSERT INTO academic_term(label,sort_order) VALUES($1,1) RETURNING id", [T]))!.id;
    ids[T2] = (await db.q1<any>("INSERT INTO academic_term(label,sort_order) VALUES($1,2) RETURNING id", [T2]))!.id;
    admin = (await db.q1<any>("INSERT INTO app_user(email,password_hash,full_name,role) VALUES('admin@test','x','Admin','ADMIN') RETURNING id, email"))!;
    await db.q("INSERT INTO zone_rule_set(name,effective_term_id,status,created_by,approved_by) VALUES('test rules',$1,'APPROVED',$2,$2)", [ids[T], admin.id]);

    // Fixture for T1 / College A, P1. Subject failure rates: S10 1/10 = 10.00%, S11 1/9 = 11.11%, S40 2/5 = 40.00%, S41 5/12 = 41.67%
    const rows: Row[] = [
      ...range(1, 10).map((i) => ({ student: st(i), code: "S10", score: i === 1 ? FAIL : PASS })),
      { student: st(13), code: "S10", score: null }, // ungraded: excluded from S10's denominator
      ...range(1, 9).map((i) => ({ student: st(i), code: "S11", score: i === 1 ? FAIL : PASS })),
      ...range(1, 5).map((i) => ({ student: st(i), code: "S40", score: i <= 2 ? FAIL : PASS })),
      ...range(1, 12).map((i) => ({ student: st(i), code: "S41", score: i <= 5 ? FAIL : 75, year: i === 12 ? "" : "YEAR 1" })),
      { student: "B01", code: "S10", score: PASS, college: "College B" },
    ];
    await load(rows);
    await load([{ student: "X01", code: "S99", score: 80, teacher: "OTHER CAMPUS TEACHER" }], { campus: "T2" }); // same college, other campus
  });
  afterAll(async () => { if (db) await db.pool.end(); });

  const f = () => ({ termId: ids[T], period: "P1", campusId: ids["T1"], collegeId: ids["College A"] });
  const zoneOf = async (sql: string, p: any[]) => (await db.q1<any>(sql, p))?.zone;
  const studentZone = (no: string) => zoneOf(`SELECT z.zone FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id JOIN student s ON s.id=z.student_id
    WHERE s.student_no=$1 AND r.term_id=$2 AND r.period='P1'`, [no, ids[T]]);
  const subjectZone = (code: string) => zoneOf(`SELECT z.zone, z.fail_rate FROM subject_result_snapshot z JOIN current_run r ON r.id=z.run_id JOIN course c ON c.id=z.course_id
    WHERE c.code=$1 AND r.term_id=$2 AND r.period='P1'`, [code, ids[T]]);

  it("[4,6] commits every valid row and keeps the original file with its fingerprint", async () => {
    const b = await db.q1<any>("SELECT * FROM import_batch WHERE id=1");
    expect(b.status).toBe("COMMITTED");
    expect(b.committed_rows).toBe(b.valid_rows);
    expect(fs.existsSync(b.stored_path)).toBe(true);
    expect(b.file_hash).toMatch(/^[0-9a-f]{64}$/);
    const orphan = await db.q1<any>("SELECT count(*)::int n FROM grade_record WHERE import_row_id IS NULL");
    expect(orphan.n).toBe(0); // every grade traceable to its source row
  });

  it("[7] student zones: 0 failed = Green, 1 = Yellow, 2+ = Red; a score of exactly 60 passes", async () => {
    expect(await studentZone(st(1))).toBe("RED"); // 4 failed
    expect(await studentZone(st(2))).toBe("RED"); // 2 failed
    expect(await studentZone(st(3))).toBe("YELLOW"); // 1 failed
    expect(await studentZone(st(6))).toBe("GREEN"); // all scores exactly 60 or above
  });

  it("[8] subject zones at the boundaries: 10.00% Green, 11.11% Yellow, 40.00% Yellow, 41.67% Red", async () => {
    expect(await subjectZone("S10")).toBe("GREEN");
    expect(await subjectZone("S11")).toBe("YELLOW");
    expect(await subjectZone("S40")).toBe("YELLOW");
    expect(await subjectZone("S41")).toBe("RED");
  });

  it("(item 11) students with no graded subject are counted, not silently dropped", async () => {
    expect(await studentZone(st(13))).toBeUndefined();
    expect(await analytics.ungradedStudents(f())).toBe(1);
  });

  it("[5] rejects a non-xlsx file and a file with a missing required column", async () => {
    await expect(importer.stageImport({ buffer: Buffer.from("a,b"), filename: "grades.csv", userId: admin.id, termId: ids[T], campusId: ids["T1"], period: "P1" }))
      .rejects.toThrow(/xlsx/);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ SESSION: T, P1: 70 }]), "Grade Deliberation Report");
    await expect(importer.stageImport({ buffer: XLSX.write(wb, { type: "buffer", bookType: "xlsx" }), filename: "x.xlsx", userId: admin.id, termId: ids[T], campusId: ids["T1"], period: "P1" }))
      .rejects.toThrow(/Missing required column/);
  });

  it("(item 4) a batch cannot be committed twice, even by two simultaneous requests", async () => {
    const id = await stage([{ student: st(1), code: "S10", score: 70 }], { period: "P2" });
    const results = await Promise.allSettled([importer.commitImport(id, admin), importer.commitImport(id, admin)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    const n = await db.q1<any>("SELECT count(*)::int n FROM snapshot_run WHERE batch_id=$1", [id]);
    expect(n.n).toBe(1);
  });

  it("(item 4) a second preview of the same rows is SKIPPED at commit, never reported as committed", async () => {
    const a = await stage([{ student: st(2), code: "S10", score: 70 }], { period: "P3" });
    const b = await stage([{ student: st(2), code: "S10", score: 10 }], { period: "P3" }); // staged before `a` is committed
    expect((await importer.commitImport(a, admin)).inserted).toBe(1);
    const r = await importer.commitImport(b, admin);
    expect(r).toMatchObject({ inserted: 0, skipped: 1 });
    const rows = await db.q<any>("SELECT status FROM import_row WHERE batch_id=$1", [b]);
    expect(rows.map((x) => x.status)).toEqual(["SKIPPED"]);
    const g = await db.q1<any>(`SELECT g.score FROM grade_record g JOIN student s ON s.id=g.student_id WHERE s.student_no=$1 AND g.period='P3'`, [st(2)]);
    expect(Number(g.score)).toBe(70); // first value kept, never overwritten
  });

  it("(item 12) the commit's audit entry is written in the same transaction", async () => {
    const a = await db.q1<any>("SELECT count(*)::int n FROM audit_log WHERE action='IMPORT_COMMIT'");
    const b = await db.q1<any>("SELECT count(*)::int n FROM import_batch WHERE status='COMMITTED'");
    expect(a.n).toBe(b.n);
  });

  it("[20] (item 3) old snapshots still verify after the COO adds a missing year level", async () => {
    const before = (await db.q1<any>("SELECT id FROM current_run WHERE term_id=$1 AND campus_id=$2 AND period='P1'", [ids[T], ids["T1"]]))!.id;
    expect((await analytics.verifySnapshot(before)).ok).toBe(true);
    const e = await db.q1<any>(`SELECT e.id FROM enrollment e JOIN student s ON s.id=e.student_id WHERE s.student_no=$1`, [st(12)]);
    await db.q("INSERT INTO year_level_supplement(enrollment_id,year_level,reason,created_by) VALUES($1,3,'registrar record',$2)", [e.id, admin.id]);
    const after = await analytics.runSnapshot(ids[T], ids["T1"], "P1", admin.id);
    expect((await analytics.verifySnapshot(before)).ok).toBe(true); // unchanged history
    expect((await analytics.verifySnapshot(after)).ok).toBe(true);
    const yl = await db.q1<any>(`SELECT z.year_level FROM student_zone_snapshot z JOIN student s ON s.id=z.student_id WHERE z.run_id=$1 AND s.student_no=$2`, [after, st(12)]);
    expect(yl.year_level).toBe(3);
    const raw = await db.q1<any>("SELECT year_level FROM enrollment WHERE id=$1", [e.id]);
    expect(raw.year_level).toBeNull(); // the SIS value itself is never changed
  });

  it("(item 10) a program shift in a later term moves the student without rewriting the earlier term", async () => {
    const oldRun = (await db.q1<any>("SELECT id FROM current_run WHERE term_id=$1 AND campus_id=$2 AND period='P1'", [ids[T], ids["T1"]]))!.id;
    await load([{ student: st(3), code: "S10", score: 80, college: "College B", session: T2 }], { term: T2 });
    const s = await db.q1<any>("SELECT college_id FROM student WHERE student_no=$1", [st(3)]);
    expect(s.college_id).toBe(ids["College B"]);
    const z = await db.q1<any>(`SELECT z.college_id FROM student_zone_snapshot z JOIN student s ON s.id=z.student_id WHERE z.run_id=$1 AND s.student_no=$2`, [oldRun, st(3)]);
    expect(z.college_id).toBe(ids["College A"]);
    expect((await analytics.verifySnapshot(oldRun)).ok).toBe(true);
  });

  it("[3] (item 2) an SLC cannot reach students, subjects or teachers of another campus or college", async () => {
    const slc = { id: 99, email: "slc@test", full_name: "SLC", role: "SLC" as const, campus_id: ids["T1"], college_id: ids["College A"] };
    const sid = async (no: string) => (await db.q1<any>("SELECT id FROM student WHERE student_no=$1", [no]))!.id;
    expect(await concerns.studentForScope(slc, await sid(st(1)))).toBeTruthy();
    expect(await concerns.studentForScope(slc, await sid("X01"))).toBeNull(); // same college, other campus
    expect(await concerns.studentForScope(slc, await sid("B01"))).toBeNull(); // same campus, other college
    const cid = async (code: string) => (await db.q1<any>("SELECT id FROM course WHERE code=$1", [code]))!.id;
    expect(await concerns.courseForScope(slc, await cid("S41"))).toBeTruthy();
    expect(await concerns.courseForScope(slc, await cid("S99"))).toBeFalsy();
    const tid = (await db.q1<any>("SELECT id FROM teacher WHERE full_name='OTHER CAMPUS TEACHER'"))!.id;
    expect(await concerns.teacherForScope(slc, tid)).toBeFalsy();
    expect(await concerns.studentForScope(slc, 987654)).toBeNull(); // unknown IDs look the same as forbidden ones
  });

  describe("SLC imports (own campus + college only)", () => {
    const slcStage = (rows: Row[], period = "P3") => importer.stageImport({ buffer: workbook(rows, period), filename: "slc.xlsx", userId: admin.id,
      termId: ids[T], campusId: ids["T1"], collegeId: ids["College A"], period });
    const errorsOf = async (id: number) => (await db.q<any>("SELECT row_number, issue_type FROM import_row_issue WHERE batch_id=$1 AND severity='ERROR' ORDER BY row_number", [id]))
      .map((e) => [e.row_number, e.issue_type]);

    it("accepts own rows; rejects other colleges and students who belong elsewhere, without moving them", async () => {
      const where = () => db.q<any>("SELECT student_no, campus_id, college_id FROM student WHERE student_no IN ('B01','X01') ORDER BY 1");
      const before = await where();
      const id = await slcStage([
        { student: st(1), code: "SLC1", score: 80 }, { student: "NEW01", code: "SLC1", score: 50 },
        { student: "B01", code: "SLC1", score: 70, college: "College B" }, // says College B
        { student: "B01", code: "SLC2", score: 70 },                       // College B student relabelled as College A
        { student: "X01", code: "SLC1", score: 70 },                       // same college, other campus
      ]);
      expect(await errorsOf(id)).toEqual([[4, "OUTSIDE_YOUR_COLLEGE"], [5, "STUDENT_OUTSIDE_SCOPE"], [6, "STUDENT_OUTSIDE_SCOPE"]]);
      expect((await importer.commitImport(id, admin)).inserted).toBe(2);
      expect(await where()).toEqual(before);
    });

    it("refuses to commit when a student moved to another college after the preview", async () => {
      const id = await slcStage([{ student: "MOVER", code: "SLC1", score: 80 }]);
      await load([{ student: "MOVER", code: "SLC3", score: 80, college: "College B" }], { period: "P3" });
      await expect(importer.commitImport(id, admin)).rejects.toThrow(/another campus or college/);
      expect((await db.q1<any>("SELECT count(*)::int n FROM grade_record WHERE batch_id=$1", [id])).n).toBe(0);
    });

    it("an SLC reaches only imports of their own campus + college, never Admin imports; the COO reaches none", async () => {
      const { canAccessBatch } = await import("@/features/imports/access");
      const own = await slcStage([{ student: st(2), code: "SLC9", score: 80 }]);
      const u = (role: string, campus: string | null, college: string | null) => ({ id: 1, email: "", full_name: "", role, campus_id: campus && ids[campus], college_id: college && ids[college] }) as any;
      expect(await canAccessBatch(u("SLC", "T1", "College A"), own)).toBe(true);
      expect(await canAccessBatch(u("SLC", "T1", "College B"), own)).toBe(false);
      expect(await canAccessBatch(u("SLC", "T2", "College A"), own)).toBe(false);
      expect(await canAccessBatch(u("SLC", "T1", "College A"), 1)).toBe(false); // Admin import
      expect(await canAccessBatch(u("ADMIN", null, null), own)).toBe(true);
      expect(await canAccessBatch(u("COO", null, null), own)).toBe(false);
    });

    it("two imports committed at the same time both end up in the latest snapshot", async () => {
      const a = await slcStage([{ student: "PAR01", code: "PARA", score: 80 }], "P2"), b = await slcStage([{ student: "PAR02", code: "PARB", score: 80 }], "P2");
      await Promise.all([importer.commitImport(a, admin), importer.commitImport(b, admin)]);
      const z = await db.q<any>(`SELECT s.student_no FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id JOIN student s ON s.id=z.student_id
        WHERE r.term_id=$1 AND r.campus_id=$2 AND r.period='P2' AND s.student_no LIKE 'PAR%' ORDER BY 1`, [ids[T], ids["T1"]]);
      expect(z.map((x) => x.student_no)).toEqual(["PAR01", "PAR02"]);
    });
  });

  it("(item 7) the database itself refuses a rule set that makes no sense", async () => {
    await expect(db.q("INSERT INTO zone_rule_set(name,effective_term_id,student_yellow_min,student_red_min) VALUES('bad',$1,2,2)", [ids[T]])).rejects.toThrow(/check constraint/);
  });

  it("migrations are recorded and not applied twice", async () => {
    expect(await migrate.applySchema()).toEqual([]);
  });

  describe("client template (exact 24-column export, made-up data)", () => {
    // Same headers, same order and same value styles as the real export: quoted student IDs, "YEAR n", "-" for not applicable
    const sheet = (headers: readonly string[], rows: Record<string, any>[]) => {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[...headers], ...rows.map((r) => headers.map((h) => r[h] ?? null))]), "Grade Deliberation Report");
      return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    };
    const row = (sid: string, code: string, p1: number, ssp?: [string, string]) => ({
      SESSION: T2, COLLEGE: "College A", COURSE: "Program A", "STUDENT ID": `'${sid}`, NAME: `TEMPLATE ${sid}`, SEMESTER: "Y1S2", "YEAR LEVEL": "YEAR 1",
      CODE: code, "SUBJECT NAME": `SUBJECT ${code}`, "SUBJECT TYPE": "Lecture", UNITS: 3, SECTION: "TPL-1", TEACHER: `TEACHER ${code}`,
      "SSP SECTION": ssp?.[0] ?? "-", "SSP ADVISER": ssp?.[1] ?? "-", MODALITY: "Onsite", "ENLISTMENT MODE": "Regular", "ADMISSION TYPE": "New",
      GENDER: "F", P3: 0, P1: p1, P2: 0, GRADE: "", REMARKS: "",
    });
    const rows = [row("TPL01", "TPL-A", 85), row("TPL01", "SSP-1", 90, ["SSP-A1", "ADVISER ONE"]), row("TPL02", "TPL-A", 50)];
    const stageFile = (buffer: Buffer) => importer.stageImport({ buffer, filename: "2627S1M.xlsx", userId: admin.id, termId: ids[T2], campusId: ids["T2"], period: "P1" });

    it("imports the client's exact layout with no errors", async () => {
      const id = await stageFile(sheet(importer.CLIENT_TEMPLATE, rows));
      const errors = await db.q<any>("SELECT * FROM import_row_issue WHERE batch_id=$1 AND severity='ERROR'", [id]);
      expect(errors).toEqual([]);
      const r = await importer.commitImport(id, admin);
      expect(r.inserted).toBe(3);
    });

    it("keeps SSP SECTION and SSP ADVISER on the enrollment; '-' is stored as empty", async () => {
      const e = await db.q<any>(`SELECT s.student_no, e.ssp_section, e.ssp_adviser FROM enrollment e JOIN student s ON s.id=e.student_id
        WHERE e.term_id=$1 AND s.student_no LIKE 'TPL%' ORDER BY 1`, [ids[T2]]);
      expect(e).toEqual([
        { student_no: "TPL01", ssp_section: "SSP-A1", ssp_adviser: "ADVISER ONE" },
        { student_no: "TPL02", ssp_section: null, ssp_adviser: null },
      ]);
      const v = await db.q1<any>("SELECT ssp_adviser, effective_year_level FROM enrollment_current e JOIN student s ON s.id=e.student_id WHERE s.student_no='TPL01' AND e.term_id=$1", [ids[T2]]);
      expect(v).toEqual({ ssp_adviser: "ADVISER ONE", effective_year_level: 1 });
    });

    it("column order does not matter, but a renamed required column is refused", async () => {
      const shuffled = [...importer.CLIENT_TEMPLATE].reverse();
      await expect(stageFile(sheet(shuffled, [row("TPL03", "TPL-A", 70)]))).resolves.toBeTypeOf("number");
      const renamed = importer.CLIENT_TEMPLATE.map((h) => (h === "STUDENT ID" ? "STUDENT NO" : h));
      await expect(stageFile(sheet(renamed, [{ ...row("TPL04", "TPL-A", 70), "STUDENT NO": "'TPL04" }]))).rejects.toThrow(/Missing required column\(s\): STUDENT ID/);
    });
  });
});
