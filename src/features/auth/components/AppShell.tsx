import Link from "next/link";
import type { User } from "@/lib/auth";
import { NAV, ROLE_SCOPE } from "../nav";
import { signOut } from "../actions";
import styles from "./AppShell.module.css";

/** Sidebar with the role's links and the signed-in user, around the page content. */
export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}><b>PHINMA</b><span>SLC Analytics &amp; Deliberation</span></div>
        <nav className={styles.nav}>{NAV[user.role].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        <div className={styles.me}>
          <div><b>{user.full_name}</b></div>
          <div className={styles.meRole}>{user.role} · {ROLE_SCOPE[user.role]}</div>
          <form action={signOut}><button className="btn ghost">Sign out</button></form>
        </div>
      </aside>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
