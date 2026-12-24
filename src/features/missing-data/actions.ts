"use server";
/* COO-only writes. Public endpoints: role, values and record state are all re-checked here. */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { q, q1, tx } from "@/lib/db";
import { audit } from "@/lib/audit";
import { runSnapshot } from "@/lib/analytics";
import { YEAR_LEVELS } from "./queries";

const fail = (msg: string) => redirect("/missing-data?error=" + encodeURIComponent(msg));

/** Adds a year level BESIDE the SIS value (which is never changed), audits it and recalculates zones — all in one transaction. */
export async function addYearLevel(fd: FormData) {
  const me = await requireUser(["COO"]);
  const yl = Number(fd.get("year_level")), reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
  if (!YEAR_LEVELS.includes(yl)) fail("Choose a valid year level.");
  if (!reason) fail("A reason or source is required for every added value.");
  await tx(async (c) => {
    const e = await q1<any>(`SELECT * FROM enrollment WHERE id=$1 AND year_level IS NULL FOR UPDATE`, [Number(fd.get("id"))], c);
    if (!e || (await q1("SELECT 1 FROM year_level_supplement WHERE enrollment_id=$1", [e.id], c))) return; // already filled
    const y = (await q1<any>(`INSERT INTO year_level_supplement(enrollment_id,year_level,reason,created_by) VALUES($1,$2,$3,$4) RETURNING id`, [e.id, yl, reason, me.id], c))!;
    await audit(me, "MISSING_DATA_ADD", "enrollment", e.id, { field: "year_level", sis_value: null, added_value: yl, reason, supplement_id: y.id }, c);
    const runs = await q<any>("SELECT DISTINCT period FROM snapshot_run WHERE term_id=$1 AND campus_id=$2 ORDER BY period", [e.term_id, e.campus_id], c);
    for (const r of runs) await runSnapshot(e.term_id, e.campus_id, r.period, me.id, null, c);
  });
  revalidatePath("/missing-data");
}
