/** Outcome review: movement between zones from P1 to the latest period, plus completion counts. Read-only. */
import { studentMovement, type Filter } from "@/lib/analytics";
import { interventionCounts, concernCounts } from "@/features/concerns/queries";

const RANK: Record<string, number> = { GREEN: 0, YELLOW: 1, RED: 2 };

/** Pure calculation, kept separate from the database so it can be unit-tested. */
export function summariseMovement(rows: { p1?: string | null; p2?: string | null; p3?: string | null }[]) {
  const last = (r: any) => r.p3 ?? r.p2 ?? r.p1;
  const atRisk = rows.filter((r) => r.p1 && r.p1 !== "GREEN");
  const improved = atRisk.filter((r) => last(r) && RANK[last(r)] < RANK[r.p1!]);
  const worse = rows.filter((r) => r.p1 && last(r) && RANK[last(r)] > RANK[r.p1]);
  const redAtP1 = rows.filter((r) => r.p1 === "RED").length;
  const outOfRed = rows.filter((r) => r.p1 === "RED" && last(r) !== "RED").length;
  return { atRisk: atRisk.length, improved, worse: worse.length, redAtP1, outOfRed };
}

export async function outcomeData(f: Omit<Filter, "period">) {
  const [rows, interventions, concerns] = await Promise.all([studentMovement(f), interventionCounts(f.campusId, f.collegeId), concernCounts(f.campusId, f.collegeId)]);
  return { hasData: rows.length > 0, ...summariseMovement(rows), interventions, concerns };
}
export type OutcomeData = Awaited<ReturnType<typeof outcomeData>>;
