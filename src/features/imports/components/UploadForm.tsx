import { PERIODS } from "@/lib/analytics";

/**
 * `lockedTo` is set for an SLC: the campus + college are shown, not chosen (the server enforces them either way).
 * Posts to /api/imports (multipart upload). Nothing is saved to grade tables until the preview is confirmed.
 */
export function UploadForm({ terms, campuses, lockedTo }: { terms: any[]; campuses: any[]; lockedTo?: string }) {
  return (
    <form action="/api/imports" method="post" encType="multipart/form-data" className="card form">
      <h3>Upload SIS export (.xlsx) — one grading period per import</h3>
      <div className="row">
        <label>Term<select name="term_id">{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        {!lockedTo && <label>Campus<select name="campus_id">{campuses.map((c) => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}</select></label>}
        <label>Grading period<select name="period">{PERIODS.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      <p className="muted">{lockedTo ? <>Importing for <b>{lockedTo}</b>. Rows from other colleges are rejected.</> : "The file has no campus column, so the campus is chosen here."} Nothing is saved to the grade tables until you confirm on the preview screen.</p>
      <label>Excel file<input type="file" name="file" accept=".xlsx" required /></label>
      <button className="btn primary">Upload &amp; validate</button>
    </form>
  );
}
