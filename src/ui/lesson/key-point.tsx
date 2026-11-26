import styles from './lesson.module.css';

import type { ReactNode } from 'react';

/** State the idea to retain after practice. */
export function KeyPoint({ children }: { children: ReactNode }) {
  return (
    <section className={styles.keyPoint}>
      <h2>Key point</h2>
      {children}
    </section>
  );
}
