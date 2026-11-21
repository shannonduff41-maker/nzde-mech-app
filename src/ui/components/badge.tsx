import styles from './primitives.module.css';

/** A visible text label for a status or category. */
export function Badge({ children }: { children: string }) {
  return <span className={styles.badge}>{children}</span>;
}
