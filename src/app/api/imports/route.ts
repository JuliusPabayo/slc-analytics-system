import { NextRequest, NextResponse } from "next/server";
import { getUser, scope } from "@/lib/auth";
import { stageImport } from "@/lib/importer";
import { audit } from "@/lib/audit";
import { IMPORT_ROLES } from "@/features/imports/access";

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u || !IMPORT_ROLES.includes(u.role)) return new NextResponse("Forbidden", { status: 403 });
  const base = new URL(req.url).origin;
  try {
    const fd = await req.formData(); const file = fd.get("file") as File | null;
    if (!file || !file.size) throw new Error("Choose an .xlsx file.");
    // an SLC is always locked to their own campus + college, whatever the form sends; an Admin import covers every college
    const s = scope(u, String(fd.get("campus_id") ?? ""));
    const id = await stageImport({ buffer: Buffer.from(await file.arrayBuffer()), filename: file.name, userId: u.id, termId: Number(fd.get("term_id")), campusId: Number(s.campusId), collegeId: s.collegeId, period: String(fd.get("period")) });
    await audit(u, "IMPORT_UPLOAD", "import_batch", id, { file: file.name, period: fd.get("period") });
    return NextResponse.redirect(`${base}/admin/imports/${id}`, 303);
  } catch (e: any) { return NextResponse.redirect(`${base}/admin/imports?error=${encodeURIComponent(e.message)}`, 303); }
}
