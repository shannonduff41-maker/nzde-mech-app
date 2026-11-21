import styles from './primitives.module.css';

import type { ReactNode } from 'react';

/** Expand or collapse optional content using native disclosure semantics. */
export function Disclosure({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <details className={styles.disclosure}>
      <summary>{label}</summary>
      {children}
    </details>
  );
}
