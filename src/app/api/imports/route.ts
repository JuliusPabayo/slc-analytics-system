import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { stageImport } from "@/lib/importer";
import { audit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u || u.role !== "ADMIN") return new NextResponse("Forbidden", { status: 403 });
  const base = new URL(req.url).origin;
  try {
    const fd = await req.formData(); const file = fd.get("file") as File | null;
    if (!file || !file.size) throw new Error("Choose an .xlsx file.");
    const id = await stageImport({ buffer: Buffer.from(await file.arrayBuffer()), filename: file.name, userId: u.id, termId: Number(fd.get("term_id")), campusId: Number(fd.get("campus_id")), period: String(fd.get("period")) });
    await audit(u, "IMPORT_UPLOAD", "import_batch", id, { file: file.name, period: fd.get("period") });
    return NextResponse.redirect(`${base}/admin/imports/${id}`, 303);
  } catch (e: any) { return NextResponse.redirect(`${base}/admin/imports?error=${encodeURIComponent(e.message)}`, 303); }
}
