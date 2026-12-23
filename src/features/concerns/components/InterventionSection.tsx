import { isoDate } from "@/lib/format";
import { Chip } from "@/components/Chip";
import { addIntervention, setInterventionStatus, addFollowUp } from "../actions";
import { INTERVENTION_KINDS, INTERVENTION_STATUSES } from "../constants";
import styles from "./Entry.module.css";

type Props = { concernId: number; interventions: any[]; followUps: any[]; canWrite: boolean; canAdd: boolean };

export function InterventionSection({ concernId, interventions, followUps, canWrite, canAdd }: Props) {
  return (
    <div className="card"><h3>Interventions &amp; follow-ups</h3>
      {interventions.map((i) => <div key={i.id} className={styles.entry}>
        <b>{i.kind}</b> — {i.description}<br />
        <span className="muted">Owner: {i.owner_name} · Due: {isoDate(i.due_date)}</span> <Chip>{i.status}</Chip>
        {followUps.filter((f) => f.intervention_id === i.id).map((f) => <div key={f.id} className={styles.sub}>
          ↳ {isoDate(f.created_at)}: {f.note}{f.progress && <> · progress: {f.progress}</>}{f.next_step && <> · next: {f.next_step}</>}
        </div>)}
        {canWrite && <div className="inline">
          <form action={setInterventionStatus.bind(null, concernId)}><input type="hidden" name="iid" value={i.id} />
            <select name="status" defaultValue={i.status}>{INTERVENTION_STATUSES.map((s) => <option key={s}>{s}</option>)}</select> <button className="btn ghost">Update status</button></form>
          <form action={addFollowUp.bind(null, concernId)}><input type="hidden" name="iid" value={i.id} />
            <input name="note" placeholder="Follow-up check-in" required /><input name="progress" placeholder="Progress" /><input name="next_step" placeholder="Next step" /><button className="btn ghost">Log follow-up</button></form>
        </div>}
      </div>)}
      {!interventions.length && <p className="muted">No interventions yet.</p>}
      {canAdd && <form action={addIntervention.bind(null, concernId)} className="form">
        <div className="row">
          <label>Type<select name="kind">{INTERVENTION_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Owner<input name="owner_name" required /></label>
          <label>Due date<input type="date" name="due_date" /></label>
        </div>
        <label>Description<textarea name="description" rows={2} required /></label>
        <button className="btn">Add intervention</button>
      </form>}
    </div>
  );
}
