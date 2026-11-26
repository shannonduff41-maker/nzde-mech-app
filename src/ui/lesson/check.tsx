import { lazy, Suspense, useId, useState } from 'react';

import styles from './lesson.module.css';
import { Button } from '../components/button';

const CheckSession = lazy(() =>
  import('./check-session').then(({ CheckSession }) => ({
    default: CheckSession,
  })),
);

/** Open a short, seeded practice session within the lesson. */
export function Check({
  template,
  title = 'Check your understanding',
  count = 1,
  seed = 1,
}: {
  template: string;
  title?: string;
  count?: number;
  seed?: number;
}) {
  const [started, setStarted] = useState(false);
  const id = useId();
  return (
    <section className={styles.check} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {started ? (
        <Suspense fallback={<p role="status">Opening check…</p>}>
          <CheckSession templateId={template} count={count} seed={seed} />
        </Suspense>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            setStarted(true);
          }}
        >
          Start check
        </Button>
      )}
    </section>
  );
}
