import { addReference } from "../actions";

function AddForm({ kind, children }: { kind: string; children: React.ReactNode }) {
  return <form action={addReference} className="inline"><input type="hidden" name="kind" value={kind} />{children}<button className="btn">Add</button></form>;
}

export function ReferenceLists({ campuses, colleges, programs, terms }: { campuses: any[]; colleges: any[]; programs: any[]; terms: any[] }) {
  return (
    <div className="grid2">
      <div className="card"><h3>Campuses</h3><ul>{campuses.map((c) => <li key={c.id}><b>{c.code}</b> – {c.name}</li>)}</ul>
        <AddForm kind="campus"><input name="code" placeholder="Code" required /><input name="name" placeholder="Name" required /></AddForm></div>
      <div className="card"><h3>Academic terms</h3><ul>{terms.map((t) => <li key={t.id}>{t.label}</li>)}</ul>
        <AddForm kind="term"><input name="label" placeholder="SY 26-27 SEM I" required /><input name="sort_order" type="number" placeholder="Order" required /></AddForm></div>
      <div className="card"><h3>Colleges / departments</h3><ul>{colleges.map((c) => <li key={c.id}>{c.name}</li>)}</ul>
        <AddForm kind="college"><input name="name" placeholder="College name" required /></AddForm></div>
      <div className="card"><h3>Programs</h3><ul>{programs.map((p) => <li key={p.id}>{p.name} <span className="muted">({p.college})</span></li>)}</ul>
        <AddForm kind="program"><select name="college_id">{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input name="name" placeholder="Program name" required /></AddForm></div>
    </div>
  );
}
