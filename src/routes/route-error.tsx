import { Link } from 'react-router';

import { EmptyState } from '../ui/components/empty-state';
import styles from '../ui/shell.module.css';

/** Let a learner recover from a route failure without exposing error details. */
export function RouteError() {
  return (
    <EmptyState title="This page couldn’t load" heading="h1">
      <p>Return home and try opening the page again.</p>
      <div className={styles.routeLinks}>
        <Link to="/">Return home</Link>
      </div>
    </EmptyState>
  );
}
