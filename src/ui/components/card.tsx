import styles from './primitives.module.css';

import type { ReactNode } from 'react';

/** A bordered surface for related content. */
export function Card({ children }: { children: ReactNode }) {
  return <div className={styles.card}>{children}</div>;
}
