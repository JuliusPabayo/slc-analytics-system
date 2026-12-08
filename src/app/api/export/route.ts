import { NextRequest, NextResponse } from "next/server";
import { getUser, scope } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { studentRows, subjectRows, teacherRows, trend } from "@/lib/analytics";
import { audit } from "@/lib/audit";
import { q } from "@/lib/db";

const csv = (rows: any[][]) => rows.map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
export async function GET(req: NextRequest) {
  const u = await getUser(); if (!u) return new NextResponse("Unauthorized", { status: 401 });
  const sp = Object.fromEntries(req.nextUrl.searchParams) as Record<string, string>;
  const ctx = await getCtx(u, sp); const f = ctx.f; const type = sp.type;
  let rows: any[][] = [];
  if ((type === "students" || type === "subjects" || type === "teachers") && u.role === "ADMIN") return new NextResponse("Forbidden", { status: 403 });
  if (type === "students") rows = [["Student ID", "Name", "College", "Year", "Failed", "Graded", "Zone"], ...(await studentRows(f, { zone: sp.zone, limit: 100000 })).map((s) => [s.student_no, s.full_name, s.college, s.year_level, s.failed_count, s.graded_count, s.zone])];
  else if (type === "subjects") rows = [["Code", "Subject", "Year", "College", "Failed", "Graded", "Fail rate %", "Zone"], ...(await subjectRows(f)).map((s) => [s.code, s.title, s.year_level, s.college, s.failed_count, s.graded_count, s.fail_rate, s.zone])];
  else if (type === "teachers") rows = [["Teacher (indicator only)", "College", "Sections", "Failed", "Graded", "Fail rate %", "Indicator"], ...(await teacherRows(f)).map((s) => [s.full_name, s.college, s.sections, s.failed_count, s.graded_count, s.fail_rate, s.zone])];
  else if (type === "semester") {
    rows = [["Level", "Period", "Green", "Yellow", "Red", "Total"]];
    for (const lv of ["student", "subject", "teacher"] as const) for (const t of await trend(lv, f)) rows.push([lv, t.period, t.green, t.yellow, t.red, t.total]);
  } else return new NextResponse("Unknown export type", { status: 400 });
  await q("INSERT INTO report_run(report_type,term_id,campus_id,college_id,period,generated_by) VALUES($1,$2,$3,$4,$5,$6)", [type, f.termId, f.campusId, f.collegeId, f.period, u.id]);
  await audit(u, "REPORT_EXPORT", "report", type, { rows: rows.length - 1, campus: f.campusId, college: f.collegeId });
  return new NextResponse("\ufeff" + csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${f.period}.csv"` } });
}
