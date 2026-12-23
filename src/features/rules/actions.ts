"use server";
/* Admin-only rule-set and snapshot actions. Public endpoints: role and values are re-checked here. */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { runSnapshot, verifySnapshot } from "@/lib/analytics";
import { validateRuleSet } from "./validate";

const num = (fd: FormData, k: string) => Number(fd.get(k));
const back = (k: "msg" | "error", text: string) => redirect(`/admin/rules?${k}=` + encodeURIComponent(text));

/** Saves a new rule set as DRAFT. The same checks also exist as database CHECK constraints. */
export async function createRuleSet(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const input = { name: String(fd.get("name") ?? ""), passing_mark: num(fd, "passing_mark"), student_yellow_min: num(fd, "ymin"), student_red_min: num(fd, "rmin"),
    subject_green_max: num(fd, "gmax"), subject_yellow_max: num(fd, "ymax") };
  const errs = validateRuleSet(input);
  if (errs.length) back("error", errs.join(" "));
  const r = await q<any>(`INSERT INTO zone_rule_set(name,effective_term_id,passing_mark,student_yellow_min,student_red_min,subject_green_max,subject_yellow_max,notes,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [input.name.trim(), num(fd, "term_id"), input.passing_mark, input.student_yellow_min, input.student_red_min, input.subject_green_max, input.subject_yellow_max, String(fd.get("notes") ?? ""), me.id]);
  await audit(me, "RULESET_CREATE", "zone_rule_set", r[0].id);
  revalidatePath("/admin/rules");
}

export async function approveRuleSet(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const id = num(fd, "id");
  await q("UPDATE zone_rule_set SET status='APPROVED', approved_by=$2 WHERE id=$1 AND status='DRAFT'", [id, me.id]);
  await audit(me, "RULESET_APPROVE", "zone_rule_set", id);
  revalidatePath("/admin/rules");
}

/** Creates a NEW snapshot run; earlier runs are kept unchanged. */
export async function recalculateZones(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  let id: number;
  try { id = await runSnapshot(num(fd, "term_id"), num(fd, "campus_id"), String(fd.get("period")), me.id); }
  catch (e: any) { return back("msg", e.message); }
  await audit(me, "SNAPSHOT_RUN", "snapshot_run", id);
  back("msg", `New snapshot run #${id} created. Earlier runs are kept unchanged.`);
}

/** Recomputes a run from the grade records and its own rule set, and compares with what was saved. */
export async function verifyRun(fd: FormData) {
  await requireUser(["ADMIN"]);
  const v = await verifySnapshot(num(fd, "run"));
  back("msg", v.ok ? `Run #${v.runId}: recalculated results match the saved snapshot ✔` : `Run #${v.runId}: ${v.mismatches} mismatches ✘`);
}
