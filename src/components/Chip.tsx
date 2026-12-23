/** Small grey label, e.g. a status. tone="bad" for errors. */
export function Chip({ children, tone }: { children: React.ReactNode; tone?: "bad" }) {
  return <span className={`chip ${tone ?? ""}`}>{children}</span>;
}
