import styles from './primitives.module.css';

import type { ReactNode } from 'react';

/** Explain an empty view and present its next action when one is available. */
export function EmptyState({
  title,
  heading: Heading = 'h2',
  children,
}: {
  title: string;
  heading?: 'h1' | 'h2' | 'h3';
  children: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      <Heading>{title}</Heading>
      {children}
    </div>
  );
}
