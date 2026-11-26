import styles from './lesson.module.css';

import type { ReactNode } from 'react';

/** Start with the reason for learning the core idea. */
export function Why({ children }: { children: ReactNode }) {
  return (
    <section className={styles.why}>
      <h2>Why it matters</h2>
      {children}
    </section>
  );
}
