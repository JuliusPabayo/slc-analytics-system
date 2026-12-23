import styles from "./FilterForm.module.css";

/** The grey filter strip at the top of a page: a GET form, so filters stay in the URL and can be shared. */
export function FilterForm({ action, children }: { action?: string; children: React.ReactNode }) {
  return <form className={styles.filters} action={action} method="get">{children}</form>;
}
