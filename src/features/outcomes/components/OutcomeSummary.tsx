import Link from "next/link";
import { pct } from "@/lib/analytics";
import { Stat, StatGrid } from "@/components/Stat";
import { Zone } from "@/components/Zone";
import type { OutcomeData } from "../queries";

export function OutcomeSummary({ d }: { d: OutcomeData }) {
  const iv = d.interventions, cl = d.concerns;
  return (<>
    <StatGrid>
      <Stat label="Moved to a better zone" value={d.improved.length} sub={`of ${d.atRisk} Yellow/Red at P1 (${pct(d.improved.length, d.atRisk)}%)`} />
      <Stat label="Moved out of Red" value={d.outOfRed} sub={`of ${d.redAtP1} Red at P1 (${pct(d.outOfRed, d.redAtP1)}%)`} />
      <Stat label="Moved to a worse zone" value={d.worse} sub="P1 → latest period" tone="red" />
      <Stat label="Interventions completed" value={`${iv?.done ?? 0}/${iv?.total ?? 0}`} sub={`${pct(iv?.done ?? 0, iv?.total ?? 0)}%`} />
      <Stat label="Concerns closed" value={`${cl?.closed ?? 0}/${cl?.total ?? 0}`} />
    </StatGrid>
    <p className="muted">Zones are signals only: improvement is reviewed together with the interventions recorded in the concerns module.</p>
    <div className="card tablewrap"><h3>Students who improved (first 15)</h3><table>
      <thead><tr><th>Student</th><th>P1</th><th>P2</th><th>P3</th></tr></thead>
      <tbody>{d.improved.slice(0, 15).map((r: any) => <tr key={r.id}><td><Link href={`/students/${r.id}`}>{r.full_name}</Link></td>
        <td>{r.p1 && <Zone z={r.p1} />} <span className="muted">({r.f1})</span></td>
        <td>{r.p2 && <Zone z={r.p2} />} <span className="muted">({r.f2 ?? ""})</span></td>
        <td>{r.p3 && <Zone z={r.p3} />} <span className="muted">({r.f3 ?? ""})</span></td></tr>)}</tbody>
    </table></div>
  </>);
}
