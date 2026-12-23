import styles from "./Zone.module.css";

const LABEL: Record<string, string> = { GREEN: "Green", YELLOW: "Yellow", RED: "Red" };

/** Green / Yellow / Red zone badge. */
export function Zone({ z }: { z: string }) {
  return <span className={`${styles.zone} ${styles[z] ?? ""}`}>{LABEL[z] ?? z}</span>;
}
