"use server";
/* Admin-only reference data. Public endpoint: the role is re-checked here. */
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";

/** Adds a campus, college, program or term. `kind` comes from a hidden field, so unknown kinds are ignored. */
export async function addReference(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const kind = String(fd.get("kind")); const v = (k: string) => String(fd.get(k) ?? "").trim();
  if (kind === "campus" && v("code") && v("name")) await q("INSERT INTO campus(code,name) VALUES($1,$2) ON CONFLICT DO NOTHING", [v("code").toUpperCase(), v("name")]);
  else if (kind === "college" && v("name")) await q("INSERT INTO college(name) VALUES($1) ON CONFLICT DO NOTHING", [v("name")]);
  else if (kind === "program" && v("name")) await q("INSERT INTO program(college_id,name) VALUES($1::int,$2) ON CONFLICT DO NOTHING", [v("college_id"), v("name")]);
  else if (kind === "term" && v("label") && v("sort_order")) await q("INSERT INTO academic_term(label,sort_order) VALUES($1,$2::int) ON CONFLICT DO NOTHING", [v("label"), v("sort_order")]);
  else return;
  await audit(me, "REFERENCE_ADD", kind, undefined, Object.fromEntries([...fd.entries()].filter(([k]) => k !== "kind")));
  revalidatePath("/admin/reference");
}
