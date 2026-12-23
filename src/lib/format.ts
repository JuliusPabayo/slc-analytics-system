/** Small formatting helpers used by pages and components (no database, no UI). */

/** Builds a query string, skipping empty values: qs({ term: 1, zone: "" }) -> "?term=1". */
export const qs = (o: Record<string, unknown>) =>
  "?" + Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");

/** A date as YYYY-MM-DD, or "—" when empty. */
export const isoDate = (v: unknown) => (v ? new Date(v as string).toISOString().slice(0, 10) : "—");
