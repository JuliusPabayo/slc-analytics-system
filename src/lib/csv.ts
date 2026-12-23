/**
 * CSV export helpers.
 * Text that starts with = + - @ (or a tab / carriage return) is run as a formula when the file is opened in Excel
 * ("CSV / formula injection"), so such text is prefixed with an apostrophe. Real numbers are left as they are.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function safeCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number" || typeof v === "bigint") return String(v);
  let s = String(v);
  if (FORMULA_START.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(safeCell).join(",")).join("\n");
