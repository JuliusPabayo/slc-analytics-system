import { isoDate } from "@/lib/format";
import { addDeliberation } from "../actions";
import styles from "./Entry.module.css";

export function DeliberationSection({ concernId, rows, canAdd }: { concernId: number; rows: any[]; canAdd: boolean }) {
  return (
    <div className="card"><h3>Deliberation records</h3>
      {rows.map((d) => <div key={d.id} className={styles.entry}>
        <b>{isoDate(d.meeting_date)}</b> · {d.by}<br />
        <span className="muted">Evidence reviewed:</span> {d.evidence || "—"}<br />
        <span className="muted">Decision / agreed action:</span> {d.decision}
      </div>)}
      {!rows.length && <p className="muted">Nothing recorded yet.</p>}
      {canAdd && <form action={addDeliberation.bind(null, concernId)} className="form">
        <div className="row"><label>Meeting date<input type="date" name="meeting_date" defaultValue={new Date().toISOString().slice(0, 10)} /></label></div>
        <label>Evidence reviewed<textarea name="evidence" rows={2} /></label>
        <label>Decision / agreed action<textarea name="decision" rows={2} required /></label>
        <button className="btn">Add deliberation</button>
      </form>}
    </div>
  );
}
