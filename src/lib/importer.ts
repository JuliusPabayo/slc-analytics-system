import * as XLSX from "xlsx";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { q, q1, tx } from "./db";
import { runSnapshot } from "./analytics";
import { audit } from "./audit";
import { normalizeName } from "./names";

/**
 * The client's SIS export ("Grade Deliberation Report"), exactly as PHINMA provides it: 24 columns, in this order.
 * Columns are matched by header name, so order and extra columns do not matter; tests/unit.test.ts and tests/integration.test.ts lock it.
 * If the client changes the export, update this list, the importer and docs together.
 */
export const CLIENT_TEMPLATE = ["SESSION", "COLLEGE", "COURSE", "STUDENT ID", "NAME", "SEMESTER", "YEAR LEVEL", "CODE", "SUBJECT NAME",
  "SUBJECT TYPE", "UNITS", "SECTION", "TEACHER", "SSP SECTION", "SSP ADVISER", "MODALITY", "ENLISTMENT MODE", "ADMISSION TYPE", "GENDER",
  "P3", "P1", "P2", "GRADE", "REMARKS"] as const;
export const REQUIRED = ["SESSION", "COLLEGE", "COURSE", "STUDENT ID", "NAME", "YEAR LEVEL", "CODE", "SUBJECT NAME", "SECTION", "TEACHER"];
type Issue = { row: number | null; severity: "ERROR" | "WARNING"; type: string; message: string };
const txt = (v: any) => (v === null || v === undefined ? "" : String(v).trim());
/** The export writes "-" for "not applicable" (e.g. SSP columns on non-SSP rows). Store those as null. */
const opt = (v: any) => { const t = txt(v); return t === "" || t === "-" ? null : t; };

/**
 * Stage 1: validate an .xlsx export for ONE grading period. Nothing is written to grade tables yet.
 * `collegeId` limits the import to one college (SLC uploads); leave it empty for an Admin import of every college.
 */
export async function stageImport(o: { buffer: Buffer; filename: string; userId: number; termId: number; campusId: number; period: string; collegeId?: number | null }) {
  if (!/\.xlsx$/i.test(o.filename)) throw new Error("Only Excel (.xlsx) files are accepted.");
  if (!["P1", "P2", "P3"].includes(o.period)) throw new Error("Select exactly one grading period (P1, P2 or P3).");
  if (o.buffer.length > 40 * 1024 * 1024) throw new Error("File is larger than 40 MB.");
  let rows: any[];
  try {
    const wb = XLSX.read(o.buffer, { type: "buffer" });
    const ws = wb.Sheets["Grade Deliberation Report"] ?? wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: true });
  } catch { throw new Error("The file could not be read as an Excel workbook."); }
  if (!rows.length) throw new Error("The worksheet has no data rows.");
  const headers = Object.keys(rows[0]).map((h) => h.trim().toUpperCase());
  const missing = [...REQUIRED, o.period].filter((h) => !headers.includes(h));
  if (missing.length) throw new Error("Missing required column(s): " + missing.join(", "));
  const norm = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim().toUpperCase(), v])));

  const term = (await q1<any>("SELECT * FROM academic_term WHERE id=$1", [o.termId]))!;
  const colleges = new Set((await q<any>("SELECT name FROM college")).map((r) => r.name.toLowerCase()));
  const programs = new Set((await q<any>("SELECT name FROM program")).map((r) => r.name.toLowerCase()));
  const existing = new Set((await q<any>(`SELECT s.student_no||'|'||c.code||'|'||co.section k FROM grade_record g JOIN student s ON s.id=g.student_id
    JOIN course_offering co ON co.id=g.offering_id JOIN course c ON c.id=co.course_id WHERE co.term_id=$1 AND co.campus_id=$2 AND g.period=$3`,
    [o.termId, o.campusId, o.period])).map((r) => r.k));

  // Limited import: committing a row updates the student's college and campus, so a student who belongs elsewhere is refused.
  // Otherwise an SLC could pull any student into their own scope by listing them in a file.
  const ownCollege = o.collegeId ? (await q1<any>("SELECT name FROM college WHERE id=$1", [o.collegeId]))?.name.toLowerCase() : null;
  if (o.collegeId && !ownCollege) throw new Error("The assigned college was not found.");
  const elsewhere = new Set(o.collegeId ? (await q<any>("SELECT student_no FROM student WHERE campus_id IS DISTINCT FROM $1 OR college_id IS DISTINCT FROM $2",
    [o.campusId, o.collegeId])).map((r) => r.student_no) : []);

  const issues: Issue[] = [], staged: { n: number; status: string; raw: any }[] = [], seen = new Set<string>();
  norm.forEach((r, i) => {
    const n = i + 2; const errs: string[] = [];
    const add = (sev: Issue["severity"], type: string, message: string) => { issues.push({ row: n, severity: sev, type, message }); if (sev === "ERROR") errs.push(type); };
    const studentNo = txt(r["STUDENT ID"]).replace(/^'/, "");
    const code = txt(r["CODE"]), section = txt(r["SECTION"]), teacher = normalizeName(r["TEACHER"]);
    if (!studentNo) add("ERROR", "MISSING_STUDENT_ID", "Student ID is empty");
    if (!txt(r["NAME"])) add("ERROR", "MISSING_NAME", "Student name is empty");
    if (!code) add("ERROR", "MISSING_COURSE_CODE", "Subject code is empty");
    if (!section) add("ERROR", "MISSING_SECTION", "Section is empty");
    if (!teacher || teacher === "-") add("ERROR", "MISSING_TEACHER", "Teacher is empty");
    if (txt(r["SESSION"]).toLowerCase() !== term.label.toLowerCase()) add("ERROR", "TERM_MISMATCH", `File session "${txt(r["SESSION"])}" does not match selected term "${term.label}"`);
    if (!colleges.has(txt(r["COLLEGE"]).toLowerCase())) add("ERROR", "UNMAPPED_COLLEGE", `College "${txt(r["COLLEGE"])}" is not in the reference data`);
    else if (ownCollege && txt(r["COLLEGE"]).toLowerCase() !== ownCollege) add("ERROR", "OUTSIDE_YOUR_COLLEGE", `College "${txt(r["COLLEGE"])}" is not your assigned college`);
    else if (elsewhere.has(studentNo)) add("ERROR", "STUDENT_OUTSIDE_SCOPE", `Student ${studentNo} is recorded under another campus or college; ask the Admin to import this row`);
    if (!programs.has(txt(r["COURSE"]).toLowerCase())) add("ERROR", "UNMAPPED_PROGRAM", `Program "${txt(r["COURSE"])}" is not in the reference data`);
    const yl = txt(r["YEAR LEVEL"]).match(/\d+/);
    if (!yl) add("WARNING", "MISSING_YEAR_LEVEL", "Year level is empty (can be completed later by the COO as missing data)");
    // period score
    const rawScore = r[o.period]; let status = "UNGRADED", score: number | null = null, scoreRaw = txt(rawScore);
    if (typeof rawScore === "number" || (/^\d+(\.\d+)?$/.test(scoreRaw))) {
      const v = Number(rawScore);
      if (v < 0 || v > 100) add("ERROR", "SCORE_OUT_OF_RANGE", `${o.period} score ${v} is outside 0–100`);
      else if (v === 0) status = "UNGRADED"; else { status = "GRADED"; score = v; }
    } else if (scoreRaw && !/^(NA|N\/A|-)$/i.test(scoreRaw)) { status = "INCOMPLETE"; add("WARNING", "NON_NUMERIC_SCORE", `${o.period} value "${scoreRaw}" treated as incomplete (excluded from rates)`); }
    const key = `${studentNo}|${code}|${section}`;
    if (studentNo && code) {
      if (seen.has(key)) add("ERROR", "DUPLICATE_IN_FILE", `Duplicate record for student ${studentNo}, ${code}, ${section}`);
      seen.add(key);
      if (existing.has(`${studentNo}|${code}|${section}`)) add("ERROR", "ALREADY_IMPORTED", `This record already exists for ${o.period}; existing grades are never overwritten`);
    }
    staged.push({ n, status: errs.length ? "REJECTED" : "VALID", raw: {
      student_no: studentNo, name: txt(r["NAME"]), college: txt(r["COLLEGE"]), program: txt(r["COURSE"]), year_level: yl ? Number(yl[0]) : null,
      semester_code: txt(r["SEMESTER"]), code, title: txt(r["SUBJECT NAME"]), subject_type: txt(r["SUBJECT TYPE"]), units: Number(r["UNITS"]) || null,
      section, teacher, modality: txt(r["MODALITY"]), enlistment: txt(r["ENLISTMENT MODE"]), admission: txt(r["ADMISSION TYPE"]), gender: txt(r["GENDER"]),
      score, score_raw: scoreRaw, grade_status: status, final_grade: txt(r["GRADE"]), remarks: txt(r["REMARKS"]),
      ssp_section: opt(r["SSP SECTION"]), ssp_adviser: opt(r["SSP ADVISER"]) } });
  });

  const dir = process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads"); fs.mkdirSync(dir, { recursive: true });
  const fileHash = crypto.createHash("sha256").update(o.buffer).digest("hex");
  const stored = path.join(dir, `${Date.now()}-${fileHash.slice(0, 12)}.xlsx`);
  fs.writeFileSync(stored, o.buffer);
  const valid = staged.filter((s) => s.status === "VALID").length;

  return tx(async (c) => {
    const b = (await q<any>(`INSERT INTO import_batch(filename,file_hash,stored_path,uploaded_by,term_id,campus_id,period,total_rows,valid_rows,rejected_rows,college_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [o.filename, fileHash, stored, o.userId, o.termId, o.campusId, o.period, staged.length, valid, staged.length - valid, o.collegeId ?? null], c))[0];
    for (let i = 0; i < staged.length; i += 2000) {
      const chunk = staged.slice(i, i + 2000);
      await q(`INSERT INTO import_row(batch_id,row_number,status,raw) SELECT $1,(x->>'n')::int,x->>'status',x->'raw' FROM jsonb_array_elements($2::jsonb) x`, [b.id, JSON.stringify(chunk)], c);
    }
    for (let i = 0; i < issues.length; i += 2000)
      await q(`INSERT INTO import_row_issue(batch_id,row_number,severity,issue_type,message)
        SELECT $1,(x->>'row')::int,x->>'severity',x->>'type',x->>'message' FROM jsonb_array_elements($2::jsonb) x`, [b.id, JSON.stringify(issues.slice(i, i + 2000))], c);
    return b.id as number;
  });
}

/**
 * Stage 2: after confirmation, write valid rows to the grade tables and recompute zones — all in ONE transaction,
 * together with the audit entry. The batch row is locked first, so a double-click or two admins committing at once
 * cannot commit the same file twice.
 */
export async function commitImport(batchId: number, user: { id: number; email: string }) {
  return tx(async (c) => {
    const b = await q1<any>("SELECT * FROM import_batch WHERE id=$1 FOR UPDATE", [batchId], c);
    if (!b || b.status !== "PREVIEW") throw new Error("This import is not waiting for confirmation (it may already have been committed or cancelled).");
    const term = (await q1<any>("SELECT sort_order FROM academic_term WHERE id=$1", [b.term_id], c))!;
    const V = `FROM import_row r WHERE r.batch_id=$1 AND r.status='VALID'`;
    if (b.college_id) { // limited import: a student may have been moved by another import since the preview, so check again
      const moved = (await q1<any>(`SELECT count(DISTINCT s.id)::int n FROM import_row r JOIN student s ON s.student_no=r.raw->>'student_no'
        WHERE r.batch_id=$1 AND r.status='VALID' AND (s.campus_id IS DISTINCT FROM $2 OR s.college_id IS DISTINCT FROM $3)`, [batchId, b.campus_id, b.college_id], c))!.n;
      if (moved) throw new Error(`${moved} student(s) in this file now belong to another campus or college. Cancel this import and upload the file again.`);
    }
    // a student's college/program/campus follow their MOST RECENT term; older terms keep theirs on the enrollment row
    await q(`INSERT INTO student(student_no,full_name,gender,admission_type,college_id,program_id,campus_id)
      SELECT DISTINCT ON (r.raw->>'student_no') r.raw->>'student_no', r.raw->>'name', r.raw->>'gender', r.raw->>'admission',
        (SELECT id FROM college WHERE lower(name)=lower(r.raw->>'college')), (SELECT id FROM program WHERE lower(name)=lower(r.raw->>'program')), $2 ${V}
      ON CONFLICT (student_no) DO UPDATE SET college_id=EXCLUDED.college_id, program_id=EXCLUDED.program_id, campus_id=EXCLUDED.campus_id
        WHERE $3::int >= COALESCE((SELECT max(t.sort_order) FROM enrollment e JOIN academic_term t ON t.id=e.term_id WHERE e.student_id=student.id), 0)`,
      [batchId, b.campus_id, term.sort_order], c);
    await q(`INSERT INTO teacher(full_name) SELECT DISTINCT r.raw->>'teacher' ${V} ON CONFLICT (full_name) DO NOTHING`, [batchId], c);
    await q(`INSERT INTO course(code,title,subject_type,units) SELECT DISTINCT ON (r.raw->>'code') r.raw->>'code', r.raw->>'title', r.raw->>'subject_type', (r.raw->>'units')::numeric ${V}
      ON CONFLICT (code) DO NOTHING`, [batchId], c);
    await q(`INSERT INTO course_offering(term_id,campus_id,course_id,section,teacher_id)
      SELECT DISTINCT $2::int,$3::int,co.id,r.raw->>'section',t.id ${V.replace("FROM import_row r", "FROM import_row r JOIN course co ON co.code=r.raw->>'code' JOIN teacher t ON t.full_name=r.raw->>'teacher'")}
      ON CONFLICT DO NOTHING`, [batchId, b.term_id, b.campus_id], c);
    // SSP section/adviser appear on only one row per student (the SSP subject), so they are taken from any row that has them
    await q(`WITH ssp AS (SELECT r.raw->>'student_no' sno, max(r.raw->>'ssp_section') sec, max(r.raw->>'ssp_adviser') adv ${V} GROUP BY 1)
      INSERT INTO enrollment(student_id,term_id,campus_id,year_level,semester_code,enlistment_mode,modality,college_id,program_id,ssp_section,ssp_adviser)
      SELECT DISTINCT ON (s.id) s.id,$2::int,$3::int,(r.raw->>'year_level')::int,r.raw->>'semester_code',r.raw->>'enlistment',r.raw->>'modality',
        (SELECT id FROM college WHERE lower(name)=lower(r.raw->>'college')), (SELECT id FROM program WHERE lower(name)=lower(r.raw->>'program')), ssp.sec, ssp.adv
      FROM import_row r JOIN student s ON s.student_no=r.raw->>'student_no' LEFT JOIN ssp ON ssp.sno=r.raw->>'student_no'
      WHERE r.batch_id=$1 AND r.status='VALID' ORDER BY s.id, (r.raw->>'year_level') NULLS LAST
      ON CONFLICT (student_id,term_id,campus_id) DO UPDATE SET year_level=COALESCE(enrollment.year_level,EXCLUDED.year_level),
        college_id=COALESCE(enrollment.college_id,EXCLUDED.college_id), program_id=COALESCE(enrollment.program_id,EXCLUDED.program_id),
        ssp_section=COALESCE(EXCLUDED.ssp_section,enrollment.ssp_section), ssp_adviser=COALESCE(EXCLUDED.ssp_adviser,enrollment.ssp_adviser)`,
      [batchId, b.term_id, b.campus_id], c);
    // insert grades and mark ONLY the rows that were really inserted as COMMITTED
    const res = await c.query(`WITH ins AS (
        INSERT INTO grade_record(student_id,offering_id,period,attempt_no,score,score_raw,status,final_grade,remarks,batch_id,import_row_id)
        SELECT s.id, o.id, $4, 1, (r.raw->>'score')::numeric, r.raw->>'score_raw', r.raw->>'grade_status', r.raw->>'final_grade', r.raw->>'remarks', $1, r.id
        FROM import_row r JOIN student s ON s.student_no=r.raw->>'student_no' JOIN course co ON co.code=r.raw->>'code' JOIN teacher t ON t.full_name=r.raw->>'teacher'
        JOIN course_offering o ON o.term_id=$2 AND o.campus_id=$3 AND o.course_id=co.id AND o.section=r.raw->>'section' AND o.teacher_id=t.id
        WHERE r.batch_id=$1 AND r.status='VALID' ON CONFLICT DO NOTHING RETURNING import_row_id)
      UPDATE import_row SET status='COMMITTED' WHERE id IN (SELECT import_row_id FROM ins)`, [batchId, b.term_id, b.campus_id, b.period]);
    const inserted = res.rowCount ?? 0;
    // rows still VALID were already in the database (e.g. another import of the same period was committed after this preview)
    const skipped = await q<any>(`UPDATE import_row SET status='SKIPPED' WHERE batch_id=$1 AND status='VALID' RETURNING row_number`, [batchId], c);
    if (skipped.length)
      await q(`INSERT INTO import_row_issue(batch_id,row_number,severity,issue_type,message)
        SELECT $1, n, 'WARNING', 'ALREADY_IMPORTED_AT_COMMIT', 'A grade for this record was saved by another import after this preview; existing grades are never overwritten'
        FROM unnest($2::int[]) n`, [batchId, skipped.map((r) => r.row_number)], c);
    await q(`UPDATE import_batch SET status='COMMITTED', committed_rows=$2, committed_at=now() WHERE id=$1`, [batchId, inserted], c);
    const runId = await runSnapshot(b.term_id, b.campus_id, b.period, user.id, batchId, c);
    await audit(user, "IMPORT_COMMIT", "import_batch", batchId, { period: b.period, rows: inserted, skipped: skipped.length, snapshot_run: runId, file: b.filename }, c);
    return { inserted, skipped: skipped.length, runId };
  });
}
export async function cancelImport(batchId: number, user: { id: number; email: string }) {
  await tx(async (c) => {
    const r = await c.query("UPDATE import_batch SET status='CANCELLED' WHERE id=$1 AND status='PREVIEW'", [batchId]);
    if (r.rowCount) await audit(user, "IMPORT_CANCEL", "import_batch", batchId, undefined, c);
  });
}
