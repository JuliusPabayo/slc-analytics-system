import { setUserScope, toggleUserActive, resetUserPassword } from "../actions";

const shortCollege = (n: string) => n.replace(/^(College|School) of /, "");

export function UserTable({ users, campuses, colleges }: { users: any[]; campuses: any[]; colleges: any[] }) {
  return (
    <div className="card tablewrap"><table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Scope</th><th>Active</th><th>Manage</th></tr></thead>
      <tbody>{users.map((u) => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{u.role}</td>
        <td>{u.role === "SLC" ? `${u.campus} · ${u.college}` : u.role === "COO" ? "All" : "System"}</td><td>{u.is_active ? "Yes" : "No"}</td>
        <td><div className="inline">
          <form action={toggleUserActive}><input type="hidden" name="id" value={u.id} /><button className="btn ghost">{u.is_active ? "Deactivate" : "Activate"}</button></form>
          <form action={resetUserPassword}><input type="hidden" name="id" value={u.id} /><input name="password" type="password" placeholder="New password" minLength={8} /><button className="btn ghost">Reset</button></form>
          {u.role === "SLC" && <form action={setUserScope}><input type="hidden" name="id" value={u.id} />
            <select name="campus_id" defaultValue={u.campus_id}>{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select>
            <select name="college_id" defaultValue={u.college_id}>{colleges.map((c) => <option key={c.id} value={c.id}>{shortCollege(c.name)}</option>)}</select>
            <button className="btn ghost">Set scope</button></form>}
        </div></td></tr>)}</tbody>
    </table></div>
  );
}
