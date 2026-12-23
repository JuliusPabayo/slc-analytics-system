/** Message box. tone: "warn" (default, yellow), "err" (red), "ok" (green). Renders nothing when empty. */
export function Alert({ children, tone = "warn" }: { children?: React.ReactNode; tone?: "warn" | "err" | "ok" }) {
  if (children === undefined || children === null || children === "" || children === false) return null;
  return <div className={`alert ${tone === "warn" ? "" : tone}`}>{children}</div>;
}
