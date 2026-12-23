import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { q1 } from "./db";
import { audit } from "./audit";

export type Role = "COO" | "SLC" | "ADMIN";
export type User = { id: number; email: string; full_name: string; role: Role; campus_id: number | null; college_id: number | null };
const COOKIE = "slc_session";
/** Signing key for session tokens. There is deliberately no fallback: a default secret in the code would let anyone forge a login. */
export const signingKey = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET is not set or is shorter than 32 characters. Set it in .env (see .env.example).");
  return new TextEncoder().encode(s);
};
const fails = ((globalThis as any).__fails ??= new Map<string, { n: number; until: number }>()) as Map<string, { n: number; until: number }>;

export async function login(email: string, password: string): Promise<string | null> {
  email = email.trim().toLowerCase();
  const f = fails.get(email);
  if (f && f.until > Date.now()) return "Too many failed attempts. Try again in a few minutes.";
  const u = await q1<any>("SELECT * FROM app_user WHERE lower(email)=$1 AND is_active", [email]);
  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    const n = (f?.n ?? 0) + 1; fails.set(email, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
    await audit(null, "LOGIN_FAILED", "app_user", undefined, { email });
    return "Invalid email or password.";
  }
  fails.delete(email);
  const token = await new SignJWT({ uid: u.id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("8h").sign(signingKey());
  cookies().set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 8 * 3600, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1" });
  await audit(u, "LOGIN", "app_user", u.id);
  return null;
}
export function logout() { cookies().delete(COOKIE); }

export async function getUser(): Promise<User | null> {
  const t = cookies().get(COOKIE)?.value; if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, signingKey());
    const u = await q1<User>("SELECT id,email,full_name,role,campus_id,college_id FROM app_user WHERE id=$1 AND is_active", [payload.uid]);
    return u ?? null;
  } catch { return null; }
}
/** Server-side guard used by every page, action and API route. */
export async function requireUser(roles?: Role[]): Promise<User> {
  const u = await getUser();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.role)) redirect("/?denied=1");
  return u;
}
/** Resolve the effective campus/college filter. SLC is always locked to their own scope (URL/API params are ignored). */
export function scope(u: User, reqCampus?: string | number | null, reqCollege?: string | number | null) {
  if (u.role === "SLC") return { campusId: u.campus_id as number, collegeId: u.college_id as number };
  const n = (v: any) => (v === undefined || v === null || v === "" ? null : Number(v));
  return { campusId: n(reqCampus), collegeId: n(reqCollege) };
}
export const hash = (pw: string) => bcrypt.hashSync(pw, 10);
