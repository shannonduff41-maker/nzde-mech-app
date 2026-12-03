import { useEffect, useState } from 'react';

import styles from './studio.module.css';
import { Button } from '../components/button';

/** Count up from the first word and let the learner compare against a five-minute plan. */
export function RehearsalTimer() {
  const [since, setSince] = useState<number>();
  const [now, setNow] = useState(0);
  const [previous, setPrevious] = useState(0);
  const running = since !== undefined;
  const seconds = Math.floor(
    (previous + (since === undefined ? 0 : now - since)) / 1000,
  );
  useEffect(() => {
    if (!running) return;
    const update = window.setInterval(() => {
      setNow(performance.now());
    }, 200);
    return () => {
      window.clearInterval(update);
    };
  }, [running]);
  return (
    <section
      className={[styles.stack, styles.panel].join(' ')}
      aria-labelledby="rehearsal-timer"
    >
      <h2 id="rehearsal-timer">Rehearsal timer</h2>
      <p>
        Time your talk from the first word. Aim to close within five minutes.
      </p>
      <p
        role="timer"
        aria-label="Elapsed rehearsal time"
        className={styles.timer}
      >
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </p>
      <div className={styles.tools}>
        <Button
          onClick={() => {
            const timestamp = performance.now();
            if (since === undefined) {
              setNow(timestamp);
              setSince(timestamp);
            } else {
              setPrevious(previous + timestamp - since);
              setSince(undefined);
            }
          }}
        >
          {running
            ? 'Pause timer'
            : previous > 0
              ? 'Resume timer'
              : 'Start timer'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setPrevious(0);
            setSince(undefined);
          }}
        >
          Reset timer
        </Button>
      </div>
      <p role="status">{seconds >= 300 ? 'Five minutes reached.' : ''}</p>
    </section>
  );
}
