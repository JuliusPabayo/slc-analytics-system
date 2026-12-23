"use server";
/*
 * Server actions for signing in and out. Every exported function here is a public endpoint:
 * never trust its arguments, always check the user inside.
 */
import { redirect } from "next/navigation";
import { login, logout, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function signIn(fd: FormData) {
  const err = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  redirect(err ? `/login?e=${encodeURIComponent(err)}` : "/");
}

export async function signOut() {
  const me = await requireUser();
  await audit(me, "LOGOUT");
  logout();
  redirect("/login");
}
