import Link from "next/link";
import { Chip } from "@/components/Chip";
import { Alert } from "@/components/Alert";
import { reopenConcern } from "../actions";

export function ConcernHeader({ c, targetLabel, canWrite }: { c: any; targetLabel: string; canWrite: boolean }) {
  return (<>
    <p><Link href="/concerns">← Concerns</Link></p>
    <h1>{c.title} <Chip>{c.status}</Chip></h1>
    <p className="muted">{c.target_type} · {c.period} · {targetLabel}</p>
    {c.description && <div className="card"><b>Description / evidence</b><p className="prewrap">{c.description}</p></div>}
    {c.status === "CLOSED" && <Alert tone="ok"><b>Outcome:</b> {c.outcome || "—"}{" "}
      {canWrite && <form action={reopenConcern.bind(null, c.id)} className="inlineForm"><button className="btn ghost">Reopen</button></form>}</Alert>}
  </>);
}
