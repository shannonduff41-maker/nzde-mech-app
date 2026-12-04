import { useSyncExternalStore } from 'react';

import { calculatorKeys } from './calculator-keys';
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

/** Show reproducible Math mode keystrokes beside a worked step. */
export function CalculatorSteps({ entries }: { entries: CalculatorEntry[] }) {
  const desktop = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );
  return (
    <details className={styles.calculatorSteps} open={desktop}>
      <summary>On your fx-991ES PLUS</summary>
      <p>Use Math mode (MthIO, MathO).</p>
      <ol>
        {entries.map(({ mode, keys, result }, i) => {
          const sequence = calculatorKeys(keys);
          return (
            <li key={i}>
              <span>
                COMP · {mode.angle === 'deg' ? 'Deg' : 'Rad'} ·{' '}
                {displays[mode.display ?? 'norm']}
              </span>
              <span className={styles.spokenKeys}>
                Press {sequence.map(({ spoken }) => spoken).join(', ')}.
              </span>
              <span className={styles.keySequence} aria-hidden="true">
                {sequence.map(({ cap }, position) => (
                  <kbd key={position}>{cap}</kbd>
                ))}
              </span>
              <span>
                Display <samp>{result}</samp>
              </span>
            </li>
          );
        })}
      </ol>
      <p>
        If you see a fraction, a square root or π, press{' '}
        <kbd aria-hidden="true">S⇔D</kbd>
        <span className={styles.spokenKeys}>the S to D key</span> for the
        decimal display.
      </p>
    </details>
  );
}
