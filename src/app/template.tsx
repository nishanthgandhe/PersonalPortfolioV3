import styles from "./layout.module.css";

/** Remounts when the top-level tab changes, so each tab arrives with a short fade instead of a hard swap. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className={styles.enter}>{children}</div>;
}
