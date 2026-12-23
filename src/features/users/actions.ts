"use server";
/* Admin-only account management. Public endpoints: the role is re-checked in each one. */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, hash, type Role } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";

const ROLES: Role[] = ["SLC", "COO", "ADMIN"];
const MIN_PASSWORD = 8;
const fail = (msg: string) => redirect("/admin/users?error=" + encodeURIComponent(msg));
const done = () => revalidatePath("/admin/users");

export async function createUser(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const role = String(fd.get("role")) as Role, pw = String(fd.get("password") ?? "");
  if (!ROLES.includes(role)) fail("Choose a valid role.");
  if (pw.length < MIN_PASSWORD) fail(`Password must be at least ${MIN_PASSWORD} characters.`);
  try {
    const r = await q<any>("INSERT INTO app_user(email,password_hash,full_name,role,campus_id,college_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
      [String(fd.get("email")).trim().toLowerCase(), hash(pw), String(fd.get("full_name")), role,
        role === "SLC" ? Number(fd.get("campus_id")) : null, role === "SLC" ? Number(fd.get("college_id")) : null]);
    await audit(me, "USER_CREATE", "app_user", r[0].id, { role });
  } catch (e: any) { fail(e.code === "23505" ? "Email already exists." : "SLC accounts need exactly one campus and one college."); }
  done();
}

export async function setUserScope(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const id = Number(fd.get("id"));
  await q("UPDATE app_user SET campus_id=$2, college_id=$3 WHERE id=$1 AND role='SLC'", [id, Number(fd.get("campus_id")), Number(fd.get("college_id"))]);
  await audit(me, "USER_SCOPE_CHANGE", "app_user", id, { campus: fd.get("campus_id"), college: fd.get("college_id") });
  done();
}

export async function toggleUserActive(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const id = Number(fd.get("id")); if (id === me.id) return; // an admin cannot lock themselves out
  await q("UPDATE app_user SET is_active = NOT is_active WHERE id=$1", [id]);
  await audit(me, "USER_TOGGLE_ACTIVE", "app_user", id);
  done();
}

export async function resetUserPassword(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const pw = String(fd.get("password") ?? ""); if (pw.length < MIN_PASSWORD) return;
  const id = Number(fd.get("id"));
  await q("UPDATE app_user SET password_hash=$2 WHERE id=$1", [id, hash(pw)]);
  await audit(me, "USER_PASSWORD_RESET", "app_user", id);
  done();
}
