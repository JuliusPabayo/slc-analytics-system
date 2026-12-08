import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";
import { loadConcern, writer, canSeeRestricted } from "@/lib/concerns";

export default async function ConcernPage({ params }: { params: { id: string } }) {
  const u = await requireUser(["SLC", "COO"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const c = await loadConcern(id, u);
  const canWrite = u.role === "SLC";
  const target = await q1<any>(`SELECT (SELECT full_name FROM student WHERE id=$1) s, (SELECT student_no FROM student WHERE id=$1) sno,
      (SELECT code||' – '||title FROM course WHERE id=$2) c, (SELECT full_name FROM teacher WHERE id=$3) t`, [c.student_id, c.course_id, c.teacher_id]);
  const delibs = await q<any>("SELECT d.*, a.full_name by FROM deliberation d LEFT JOIN app_user a ON a.id=d.created_by WHERE concern_id=$1 ORDER BY meeting_date, id", [id]);
  const ints = await q<any>("SELECT * FROM intervention WHERE concern_id=$1 ORDER BY id", [id]);
  const fups = await q<any>("SELECT f.* FROM follow_up f JOIN intervention i ON i.id=f.intervention_id WHERE i.concern_id=$1 ORDER BY f.id", [id]);
  const refs = await q<any>("SELECT * FROM referral WHERE concern_id=$1 ORDER BY id", [id]);
  const D = (v: any) => (v ? new Date(v).toISOString().slice(0, 10) : "—");

  async function addDelib(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("INSERT INTO deliberation(concern_id,meeting_date,evidence,decision,created_by) VALUES($1,$2,$3,$4,$5)", [id, fd.get("meeting_date") || new Date(), String(fd.get("evidence") ?? ""), String(fd.get("decision") ?? ""), me.id]);
    await q("UPDATE concern SET status='IN_PROGRESS' WHERE id=$1 AND status='OPEN'", [id]); await audit(me, "DELIBERATION_ADD", "concern", id); revalidatePath(`/concerns/${id}`); }
  async function addInt(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("INSERT INTO intervention(concern_id,kind,description,owner_name,due_date,created_by) VALUES($1,$2,$3,$4,$5,$6)", [id, String(fd.get("kind")), String(fd.get("description")), String(fd.get("owner_name")), fd.get("due_date") || null, me.id]);
    await audit(me, "INTERVENTION_ADD", "concern", id); revalidatePath(`/concerns/${id}`); }
  async function setInt(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("UPDATE intervention SET status=$1 WHERE id=$2 AND concern_id=$3", [String(fd.get("status")), Number(fd.get("iid")), id]); await audit(me, "INTERVENTION_STATUS", "intervention", Number(fd.get("iid")), { status: fd.get("status") }); revalidatePath(`/concerns/${id}`); }
  async function addFup(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    const ok = await q1("SELECT 1 FROM intervention WHERE id=$1 AND concern_id=$2", [Number(fd.get("iid")), id]); if (!ok) return;
    await q("INSERT INTO follow_up(intervention_id,note,progress,next_step,created_by) VALUES($1,$2,$3,$4,$5)", [Number(fd.get("iid")), String(fd.get("note")), String(fd.get("progress") ?? ""), String(fd.get("next_step") ?? ""), me.id]);
    await audit(me, "FOLLOWUP_ADD", "intervention", Number(fd.get("iid"))); revalidatePath(`/concerns/${id}`); }
  async function addRef(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("INSERT INTO referral(concern_id,destination,restricted_note,created_by) VALUES($1,$2,$3,$4)", [id, String(fd.get("destination")), String(fd.get("restricted_note") ?? "") || null, me.id]);
    await audit(me, "REFERRAL_CREATE", "concern", id, { destination: fd.get("destination") }); revalidatePath(`/concerns/${id}`); }
  async function setRef(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("UPDATE referral SET status=$1 WHERE id=$2 AND concern_id=$3", [String(fd.get("status")), Number(fd.get("rid")), id]); await audit(me, "REFERRAL_STATUS", "referral", Number(fd.get("rid")), { status: fd.get("status") }); revalidatePath(`/concerns/${id}`); }
  async function close(fd: FormData) { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("UPDATE concern SET status='CLOSED', closed_at=now(), outcome=$2 WHERE id=$1", [id, String(fd.get("outcome") ?? "")]); await audit(me, "CONCERN_CLOSE", "concern", id); revalidatePath(`/concerns/${id}`); }
  async function reopen() { "use server"; const me = await writer(); await loadConcern(id, me, true);
    await q("UPDATE concern SET status='IN_PROGRESS', closed_at=NULL WHERE id=$1", [id]); await audit(me, "CONCERN_REOPEN", "concern", id); revalidatePath(`/concerns/${id}`); }

  return (<>
    <p><Link href="/concerns">← Concerns</Link></p>
    <h1>{c.title} <span className="chip">{c.status}</span></h1>
    <p className="muted">{c.target_type} · {c.period} · {target?.s ? `${target.s} (${target.sno})` : target?.c ?? target?.t ?? "General"}</p>
    {c.description && <div className="card"><b>Description / evidence</b><p style={{ whiteSpace: "pre-wrap" }}>{c.description}</p></div>}
    {c.status === "CLOSED" && <div className="alert ok"><b>Outcome:</b> {c.outcome || "—"} {canWrite && <form action={reopen} style={{ display: "inline" }}><button className="btn ghost">Reopen</button></form>}</div>}

    <div className="card"><h3>Deliberation records</h3>
      {delibs.map((d) => <div key={d.id} className="entry"><b>{D(d.meeting_date)}</b> · {d.by}<br /><span className="muted">Evidence reviewed:</span> {d.evidence || "—"}<br /><span className="muted">Decision / agreed action:</span> {d.decision}</div>)}
      {!delibs.length && <p className="muted">Nothing recorded yet.</p>}
      {canWrite && c.status !== "CLOSED" && <form action={addDelib} className="form"><div className="row"><label>Meeting date<input type="date" name="meeting_date" defaultValue={new Date().toISOString().slice(0, 10)} /></label></div>
        <label>Evidence reviewed<textarea name="evidence" rows={2} /></label><label>Decision / agreed action<textarea name="decision" rows={2} required /></label><button className="btn">Add deliberation</button></form>}
    </div>

    <div className="card"><h3>Interventions &amp; follow-ups</h3>
      {ints.map((i) => <div key={i.id} className="entry"><b>{i.kind}</b> — {i.description}<br /><span className="muted">Owner: {i.owner_name} · Due: {D(i.due_date)}</span> <span className="chip">{i.status}</span>
        {fups.filter((f) => f.intervention_id === i.id).map((f) => <div key={f.id} className="sub">↳ {D(f.created_at)}: {f.note}{f.progress && <> · progress: {f.progress}</>}{f.next_step && <> · next: {f.next_step}</>}</div>)}
        {canWrite && <div className="inline">
          <form action={setInt}><input type="hidden" name="iid" value={i.id} /><select name="status" defaultValue={i.status}>{["PLANNED", "ONGOING", "DONE", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}</select> <button className="btn ghost">Update status</button></form>
          <form action={addFup}><input type="hidden" name="iid" value={i.id} /><input name="note" placeholder="Follow-up check-in" required /><input name="progress" placeholder="Progress" /><input name="next_step" placeholder="Next step" /><button className="btn ghost">Log follow-up</button></form></div>}
      </div>)}
      {!ints.length && <p className="muted">No interventions yet.</p>}
      {canWrite && c.status !== "CLOSED" && <form action={addInt} className="form"><div className="row"><label>Type<select name="kind"><option>Remediation</option><option>Tutoring</option><option>Subject support</option><option>Teaching coaching</option><option>Student conference</option><option>Other</option></select></label>
        <label>Owner<input name="owner_name" required /></label><label>Due date<input type="date" name="due_date" /></label></div><label>Description<textarea name="description" rows={2} required /></label><button className="btn">Add intervention</button></form>}
    </div>

    <div className="card"><h3>Referrals</h3>
      <p className="muted">Only the fact, date, destination and status are shared. Restricted notes are visible to the SLC and COO only.</p>
      {refs.map((r) => <div key={r.id} className="entry"><b>{({ ALC: "Active Learning Coordinator", SSP: "SSP adviser", KSH: "Kasama Support Hub" } as any)[r.destination]}</b> · {D(r.referral_date)} <span className="chip">{r.status}</span>
        {canSeeRestricted(u) && r.restricted_note && <div className="sub restricted">🔒 {r.restricted_note}</div>}
        {canWrite && <form action={setRef} className="inline"><input type="hidden" name="rid" value={r.id} /><select name="status" defaultValue={r.status}>{["SENT", "ACKNOWLEDGED", "COMPLETED"].map((s) => <option key={s}>{s}</option>)}</select> <button className="btn ghost">Update</button></form>}</div>)}
      {!refs.length && <p className="muted">No referrals.</p>}
      {canWrite && c.status !== "CLOSED" && <form action={addRef} className="form"><div className="row"><label>Refer to<select name="destination"><option value="ALC">Active Learning Coordinator</option><option value="SSP">SSP adviser (attendance)</option><option value="KSH">Kasama Support Hub (permit / non-academic)</option></select></label></div>
        <label>Restricted note (optional)<textarea name="restricted_note" rows={2} /></label><button className="btn">Create referral</button></form>}
    </div>

    {canWrite && c.status !== "CLOSED" && <form action={close} className="card form"><h3>Close concern</h3><label>Outcome<textarea name="outcome" rows={2} placeholder="e.g. Student moved out of Red zone; remediation completed" /></label><button className="btn">Close concern</button></form>}
  </>);
}
