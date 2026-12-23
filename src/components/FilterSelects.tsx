/** Reusable <select> filters for zone and year level. */
export function ZoneSelect({ value, label = "Zone" }: { value?: string; label?: string }) {
  return (
    <label>{label}<select name="zone" defaultValue={value ?? ""}>
      <option value="">All</option><option value="RED">Red</option><option value="YELLOW">Yellow</option><option value="GREEN">Green</option>
    </select></label>
  );
}

export function YearSelect({ value }: { value?: string }) {
  return (
    <label>Year<select name="year" defaultValue={value ?? ""}>
      <option value="">All</option>{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
    </select></label>
  );
}
