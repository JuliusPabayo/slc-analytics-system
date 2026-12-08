import { redirect } from "next/navigation";
import { getUser, login } from "@/lib/auth";
export default async function Login({ searchParams }: { searchParams: { e?: string } }) {
  if (await getUser()) redirect("/");
  async function go(fd: FormData) {
    "use server";
    const err = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
    redirect(err ? `/login?e=${encodeURIComponent(err)}` : "/");
  }
  return (
    <div className="login"><form action={go} className="card loginbox">
      <h1>PHINMA Education</h1><p className="muted">Student Learning Analytics &amp; Deliberation System</p>
      {searchParams.e && <div className="alert err">{searchParams.e}</div>}
      <label>Email<input name="email" type="email" required autoFocus /></label>
      <label>Password<input name="password" type="password" required /></label>
      <button className="btn primary">Sign in</button>
    </form></div>
  );
}
