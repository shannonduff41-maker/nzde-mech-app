import { RouteError } from './route-error';
import styles from '../ui/shell.module.css';

/** Keep a main landmark available if the shell itself fails. */
export function ShellError() {
  return (
    <main className={styles.content}>
      <RouteError />
    </main>
  );
}
