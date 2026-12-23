/**
 * Normalises a person's name from the SIS export so that spelling noise does not create duplicate people:
 * "SALVADOR, IAN PAUL P  " and "Salvador,  Ian Paul P." both become "SALVADOR, IAN PAUL P".
 * This is a mitigation only: the export has no teacher ID, so two different people with the same name are still merged.
 * Ask PHINMA whether the export can include the employee number.
 */
export function normalizeName(v: unknown): string {
  return String(v ?? "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\.+$/, "")
    .trim();
}
