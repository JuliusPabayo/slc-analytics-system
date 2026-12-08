import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";

export default async function Reference() {
  await requireUser(["ADMIN"]);
  const [campuses, colleges, programs, terms] = await Promise.all([q<any>("SELECT * FROM campus ORDER BY code"), q<any>("SELECT * FROM college ORDER BY name"),
    q<any>("SELECT p.*, c.name college FROM program p LEFT JOIN college c ON c.id=p.college_id ORDER BY p.name"), q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC")]);
  async function add(fd: FormData) {
    "use server"; const me = await requireUser(["ADMIN"]);
    const kind = String(fd.get("kind")); const v = (k: string) => String(fd.get(k) ?? "").trim();
    if (kind === "campus" && v("code") && v("name")) await q("INSERT INTO campus(code,name) VALUES($1,$2) ON CONFLICT DO NOTHING", [v("code").toUpperCase(), v("name")]);
    else if (kind === "college" && v("name")) await q("INSERT INTO college(name) VALUES($1) ON CONFLICT DO NOTHING", [v("name")]);
    else if (kind === "program" && v("name")) await q("INSERT INTO program(college_id,name) VALUES($1::int,$2) ON CONFLICT DO NOTHING", [v("college_id"), v("name")]);
    else if (kind === "term" && v("label") && v("sort_order")) await q("INSERT INTO academic_term(label,sort_order) VALUES($1,$2::int) ON CONFLICT DO NOTHING", [v("label"), v("sort_order")]);
    else return;
    await audit(me, "REFERENCE_ADD", kind, undefined, Object.fromEntries([...fd.entries()].filter(([k]) => k !== "kind")));
    revalidatePath("/admin/reference");
  }
  return (<>
    <h1>Reference data</h1>
    <p className="muted">Imports are rejected when a college, program or term in the file is not defined here (mapping validation). A college is the unit an SLC is assigned to.</p>
    <div className="grid2">
      <div className="card"><h3>Campuses</h3><ul>{campuses.map((c) => <li key={c.id}><b>{c.code}</b> – {c.name}</li>)}</ul><form action={add} className="inline"><input type="hidden" name="kind" value="campus" /><input name="code" placeholder="Code" required /><input name="name" placeholder="Name" required /><button className="btn">Add</button></form></div>
      <div className="card"><h3>Academic terms</h3><ul>{terms.map((t) => <li key={t.id}>{t.label}</li>)}</ul><form action={add} className="inline"><input type="hidden" name="kind" value="term" /><input name="label" placeholder="SY 26-27 SEM I" required /><input name="sort_order" type="number" placeholder="Order" required /><button className="btn">Add</button></form></div>
      <div className="card"><h3>Colleges / departments</h3><ul>{colleges.map((c) => <li key={c.id}>{c.name}</li>)}</ul><form action={add} className="inline"><input type="hidden" name="kind" value="college" /><input name="name" placeholder="College name" required /><button className="btn">Add</button></form></div>
      <div className="card"><h3>Programs</h3><ul>{programs.map((p) => <li key={p.id}>{p.name} <span className="muted">({p.college})</span></li>)}</ul><form action={add} className="inline"><input type="hidden" name="kind" value="program" /><select name="college_id">{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input name="name" placeholder="Program name" required /><button className="btn">Add</button></form></div>
    </div>
  </>);
}
