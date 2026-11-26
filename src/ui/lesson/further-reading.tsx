import styles from './lesson.module.css';

import type { ReactNode } from 'react';

/** Group references at the end of a lesson. */
export function FurtherReading({ children }: { children: ReactNode }) {
  return (
    <section className={styles.furtherReading}>
      <h2>Further reading</h2>
      <ul>{children}</ul>
    </section>
  );
}
