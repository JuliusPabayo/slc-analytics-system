import { createRuleSet } from "../actions";

/** Browser-side limits are a convenience only; the server and the database check the same rules. */
export function RuleSetForm({ terms }: { terms: any[] }) {
  return (
    <form action={createRuleSet} className="card form"><h3>New rule set (saved as draft)</h3>
      <div className="row">
        <label>Name<input name="name" required /></label>
        <label>Effective term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Passing mark<input name="passing_mark" type="number" step="0.01" min={0.01} max={100} required defaultValue={60} /></label>
        <label>Student Yellow at ≥ failed<input name="ymin" type="number" min={1} step={1} required defaultValue={1} /></label>
        <label>Student Red at ≥ failed<input name="rmin" type="number" min={2} step={1} required defaultValue={2} /></label>
        <label>Subject Green up to %<input name="gmax" type="number" step="0.01" min={0} max={99.99} required defaultValue={10} /></label>
        <label>Subject Yellow up to %<input name="ymax" type="number" step="0.01" min={0.01} max={99.99} required defaultValue={40} /></label>
      </div>
      <label>Notes<input name="notes" /></label>
      <button className="btn primary">Save draft</button>
    </form>
  );
}
