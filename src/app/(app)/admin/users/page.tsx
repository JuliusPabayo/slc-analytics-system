import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, hash } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";

export default async function Users({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const users = await q<any>(`SELECT u.*, c.code campus, cl.name college FROM app_user u LEFT JOIN campus c ON c.id=u.campus_id LEFT JOIN college cl ON cl.id=u.college_id ORDER BY u.role, u.full_name`);
  const campuses = await q<any>("SELECT * FROM campus ORDER BY code"), colleges = await q<any>("SELECT * FROM college ORDER BY name");
  async function create(fd: FormData) {
    "use server"; const me = await requireUser(["ADMIN"]);
    const role = String(fd.get("role")); const pw = String(fd.get("password") ?? "");
    if (pw.length < 8) redirect("/admin/users?error=" + encodeURIComponent("Password must be at least 8 characters."));
    try {
      const r = await q<any>("INSERT INTO app_user(email,password_hash,full_name,role,campus_id,college_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [String(fd.get("email")).trim().toLowerCase(), hash(pw), String(fd.get("full_name")), role, role === "SLC" ? Number(fd.get("campus_id")) : null, role === "SLC" ? Number(fd.get("college_id")) : null]);
      await audit(me, "USER_CREATE", "app_user", r[0].id, { role });
    } catch (e: any) { redirect("/admin/users?error=" + encodeURIComponent(e.code === "23505" ? "Email already exists." : "SLC accounts need exactly one campus and one college.")); }
    revalidatePath("/admin/users");
  }
  async function scopeSet(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]);
    await q("UPDATE app_user SET campus_id=$2, college_id=$3 WHERE id=$1 AND role='SLC'", [Number(fd.get("id")), Number(fd.get("campus_id")), Number(fd.get("college_id"))]);
    await audit(me, "USER_SCOPE_CHANGE", "app_user", Number(fd.get("id")), { campus: fd.get("campus_id"), college: fd.get("college_id") }); revalidatePath("/admin/users"); }
  async function toggle(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]); const id = Number(fd.get("id")); if (id === me.id) return;
    await q("UPDATE app_user SET is_active = NOT is_active WHERE id=$1", [id]); await audit(me, "USER_TOGGLE_ACTIVE", "app_user", id); revalidatePath("/admin/users"); }
  async function reset(fd: FormData) { "use server"; const me = await requireUser(["ADMIN"]); const pw = String(fd.get("password") ?? ""); if (pw.length < 8) return;
    await q("UPDATE app_user SET password_hash=$2 WHERE id=$1", [Number(fd.get("id")), hash(pw)]); await audit(me, "USER_PASSWORD_RESET", "app_user", Number(fd.get("id"))); revalidatePath("/admin/users"); }
  return (<>
    <h1>Users &amp; scopes</h1>
    {searchParams.error && <div className="alert err">{searchParams.error}</div>}
    <p className="muted">Three roles only: COO (all campuses and colleges), SLC (exactly one campus and one college; several SLCs may share a campus) and System Administrator.</p>
    <form action={create} className="card form"><h3>Create account</h3><div className="row">
      <label>Full name<input name="full_name" required /></label><label>Email<input name="email" type="email" required /></label><label>Temporary password<input name="password" type="password" minLength={8} required /></label>
      <label>Role<select name="role"><option>SLC</option><option>COO</option><option>ADMIN</option></select></label>
      <label>Campus (SLC)<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
      <label>College (SLC)<select name="college_id">{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><button className="btn primary">Create</button></form>
    <div className="card tablewrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Scope</th><th>Active</th><th>Manage</th></tr></thead><tbody>
      {users.map((u) => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.role === "SLC" ? `${u.campus} · ${u.college}` : u.role === "COO" ? "All" : "System"}</td><td>{u.is_active ? "Yes" : "No"}</td>
        <td><div className="inline"><form action={toggle}><input type="hidden" name="id" value={u.id} /><button className="btn ghost">{u.is_active ? "Deactivate" : "Activate"}</button></form>
          <form action={reset}><input type="hidden" name="id" value={u.id} /><input name="password" type="password" placeholder="New password" minLength={8} /><button className="btn ghost">Reset</button></form>
          {u.role === "SLC" && <form action={scopeSet}><input type="hidden" name="id" value={u.id} /><select name="campus_id" defaultValue={u.campus_id}>{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select><select name="college_id" defaultValue={u.college_id}>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name.replace(/^(College|School) of /, "")}</option>)}</select><button className="btn ghost">Set scope</button></form>}</div></td></tr>)}</tbody></table></div>
  </>);
}
