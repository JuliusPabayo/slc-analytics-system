import { Alert } from "@/components/Alert";
import { signIn } from "../actions";
import styles from "./LoginForm.module.css";

export function LoginForm({ error }: { error?: string }) {
  return (
    <div className={styles.page}>
      <form action={signIn} className={`card ${styles.box}`}>
        <h1>PHINMA Education</h1>
        <p className="muted">Student Learning Analytics &amp; Deliberation System</p>
        <Alert tone="err">{error}</Alert>
        <label>Email<input name="email" type="email" required autoFocus /></label>
        <label>Password<input name="password" type="password" required /></label>
        <button className="btn primary">Sign in</button>
      </form>
    </div>
  );
}
