"use server";
/*
 * Server actions (writes) for the concerns workflow.
 * Every exported function here is a public endpoint that the browser can call with ANY arguments, so each one:
 *   1. checks the role   (writer() = SLC only)
 *   2. checks the scope  (loadConcern(id, me, true) = the concern is in the SLC's campus AND college)
 *   3. validates values  (against constants.ts)
 *   4. writes the audit log
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/db";
import { audit } from "@/lib/audit";
import { PERIODS } from "@/lib/analytics";
import { termExists } from "@/lib/lookups";
import { writer, loadConcern, studentForScope, courseForScope, teacherForScope } from "./access";
import { DESTINATIONS, INTERVENTION_STATUSES, REFERRAL_STATUSES, isOneOf } from "./constants";

const deny = () => redirect("/concerns?denied=1");
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const idOf = (fd: FormData, k: string) => (fd.get(k) ? Number(fd.get(k)) : null);
const refresh = (id: number) => revalidatePath(`/concerns/${id}`);

/** Opens a concern. Every target ID is re-checked here, because hidden form fields can be edited in the browser. */
export async function createConcern(fd: FormData) {
  const me = await writer();
  const sid = idOf(fd, "student_id"), cid = idOf(fd, "course_id"), tid = idOf(fd, "teacher_id");
  if (sid !== null && !(await studentForScope(me, sid))) deny();
  if (cid !== null && !(await courseForScope(me, cid))) deny();
  if (tid !== null && !(await teacherForScope(me, tid))) deny();
  const termId = Number(fd.get("term_id")), period = String(fd.get("period"));
  if (!(await termExists(termId)) || !isOneOf(PERIODS, period)) deny();
  const targetType = sid ? "STUDENT" : cid ? "SUBJECT" : tid ? "TEACHER" : "GENERAL"; // derived on the server, not trusted from the form
  const title = text(fd, "title").slice(0, 200); if (!title) return;
  const r = await q1<any>(`INSERT INTO concern(term_id,campus_id,college_id,period,target_type,student_id,course_id,teacher_id,title,description,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [termId, me.campus_id, me.college_id, period, targetType, sid, cid, tid, title, text(fd, "description"), me.id]);
  await audit(me, "CONCERN_CREATE", "concern", r!.id, { title, target: targetType });
  redirect(`/concerns/${r!.id}`);
}

export async function addDeliberation(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const decision = text(fd, "decision"); if (!decision) return;
  await q("INSERT INTO deliberation(concern_id,meeting_date,evidence,decision,created_by) VALUES($1,$2,$3,$4,$5)",
    [concernId, fd.get("meeting_date") || new Date(), text(fd, "evidence"), decision, me.id]);
  await q("UPDATE concern SET status='IN_PROGRESS' WHERE id=$1 AND status='OPEN'", [concernId]);
  await audit(me, "DELIBERATION_ADD", "concern", concernId);
  refresh(concernId);
}

export async function addIntervention(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const description = text(fd, "description"), owner = text(fd, "owner_name"); if (!description || !owner) return;
  await q("INSERT INTO intervention(concern_id,kind,description,owner_name,due_date,created_by) VALUES($1,$2,$3,$4,$5,$6)",
    [concernId, text(fd, "kind") || "Other", description, owner, fd.get("due_date") || null, me.id]);
  await audit(me, "INTERVENTION_ADD", "concern", concernId);
  refresh(concernId);
}

export async function setInterventionStatus(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const status = fd.get("status"), iid = Number(fd.get("iid")); if (!isOneOf(INTERVENTION_STATUSES, status)) return;
  // concern_id in the WHERE stops an intervention of ANOTHER concern from being changed through this one
  await q("UPDATE intervention SET status=$1 WHERE id=$2 AND concern_id=$3", [status, iid, concernId]);
  await audit(me, "INTERVENTION_STATUS", "intervention", iid, { status });
  refresh(concernId);
}

export async function addFollowUp(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const iid = Number(fd.get("iid")), note = text(fd, "note"); if (!note) return;
  if (!(await q1("SELECT 1 FROM intervention WHERE id=$1 AND concern_id=$2", [iid, concernId]))) return;
  await q("INSERT INTO follow_up(intervention_id,note,progress,next_step,created_by) VALUES($1,$2,$3,$4,$5)", [iid, note, text(fd, "progress"), text(fd, "next_step"), me.id]);
  await audit(me, "FOLLOWUP_ADD", "intervention", iid);
  refresh(concernId);
}

export async function addReferral(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const destination = fd.get("destination"); if (!isOneOf(Object.keys(DESTINATIONS), destination)) return;
  await q("INSERT INTO referral(concern_id,destination,restricted_note,created_by) VALUES($1,$2,$3,$4)", [concernId, destination, text(fd, "restricted_note") || null, me.id]);
  await audit(me, "REFERRAL_CREATE", "concern", concernId, { destination });
  refresh(concernId);
}

export async function setReferralStatus(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  const status = fd.get("status"), rid = Number(fd.get("rid")); if (!isOneOf(REFERRAL_STATUSES, status)) return;
  await q("UPDATE referral SET status=$1 WHERE id=$2 AND concern_id=$3", [status, rid, concernId]);
  await audit(me, "REFERRAL_STATUS", "referral", rid, { status });
  refresh(concernId);
}

export async function closeConcern(concernId: number, fd: FormData) {
  const me = await writer(); await loadConcern(concernId, me, true);
  await q("UPDATE concern SET status='CLOSED', closed_at=now(), outcome=$2 WHERE id=$1", [concernId, text(fd, "outcome")]);
  await audit(me, "CONCERN_CLOSE", "concern", concernId);
  refresh(concernId);
}

export async function reopenConcern(concernId: number) {
  const me = await writer(); await loadConcern(concernId, me, true);
  await q("UPDATE concern SET status='IN_PROGRESS', closed_at=NULL WHERE id=$1", [concernId]);
  await audit(me, "CONCERN_REOPEN", "concern", concernId);
  refresh(concernId);
}
