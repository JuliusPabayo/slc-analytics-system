import styles from "./Stat.module.css";

type Tone = "red" | "yellow";

/** One headline number with a label and an optional explanation line. */
export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: Tone }) {
  return (
    <div className={`${styles.stat} ${tone ? styles[tone] : ""}`}>
      <div className={styles.value}>{value}</div>
      <div className={styles.label}>{label}</div>
      {sub && <div className={styles.sub}>{sub}</div>}
    </div>
  );
}

/** Responsive row of Stat cards. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}
