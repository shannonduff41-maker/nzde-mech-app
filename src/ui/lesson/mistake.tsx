import { useLesson } from './lesson-context';
import styles from './lesson.module.css';

import type { ReactNode } from 'react';

/** Pair a recognised misconception with an authored correction. */
export function Mistake({ id, children }: { id: string; children: ReactNode }) {
  const { paper } = useLesson();
  return (
    <section id={id} className={styles.mistake}>
      <h2>Common mistake</h2>
      <p>
        <strong>{paper.shared.misconceptions[id]?.description}</strong>
      </p>
      {children}
    </section>
  );
}
