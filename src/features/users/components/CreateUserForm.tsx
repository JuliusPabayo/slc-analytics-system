import { createUser } from "../actions";

export function CreateUserForm({ campuses, colleges }: { campuses: any[]; colleges: any[] }) {
  return (
    <form action={createUser} className="card form"><h3>Create account</h3>
      <div className="row">
        <label>Full name<input name="full_name" required /></label>
        <label>Email<input name="email" type="email" required /></label>
        <label>Temporary password<input name="password" type="password" minLength={8} required /></label>
        <label>Role<select name="role"><option>SLC</option><option>COO</option><option>ADMIN</option></select></label>
        <label>Campus (SLC)<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
        <label>College (SLC)<select name="college_id">{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <button className="btn primary">Create</button>
    </form>
  );
}
