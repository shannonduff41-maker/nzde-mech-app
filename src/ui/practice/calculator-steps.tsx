import { useSyncExternalStore } from 'react';

import styles from './practice.module.css';

import type { CalculatorEntry } from '../../content/schema/calculator';

const desktopQuery = '(min-width: 48rem)';

function subscribe(update: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener('change', update);
  return () => {
    media.removeEventListener('change', update);
  };
}

const displays = { norm: 'Norm 1', sci: 'Sci 10', eng: 'ENG' };

/** Show reproducible linear-entry instructions beside a worked step. */
export function CalculatorSteps({ entries }: { entries: CalculatorEntry[] }) {
  const desktop = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );
  return (
    <details className={styles.calculatorSteps} open={desktop}>
      <summary>On your fx-991ES PLUS</summary>
      <ol>
        {entries.map(({ mode, keys, result }, i) => (
          <li key={i}>
            <span>
              COMP · {mode.angle === 'deg' ? 'Deg' : 'Rad'} ·{' '}
              {displays[mode.display ?? 'norm']}
            </span>
            <code>{keys}</code>
            <span>
              Display <samp>{result}</samp>
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
