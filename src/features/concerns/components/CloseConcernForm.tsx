import { closeConcern } from "../actions";

export function CloseConcernForm({ concernId }: { concernId: number }) {
  return (
    <form action={closeConcern.bind(null, concernId)} className="card form"><h3>Close concern</h3>
      <label>Outcome<textarea name="outcome" rows={2} placeholder="e.g. Student moved out of Red zone; remediation completed" /></label>
      <button className="btn">Close concern</button>
    </form>
  );
}
