import { useLayoutEffect, useRef } from 'react';

import styles from './practice.module.css';
import { Button } from '../components/button';
import { TemplateText } from '../lesson/template-text';

import type { ReactNode } from 'react';

const levels = ['Nudge', 'Method', 'First step'];

/** Show authored cues in sequence and make the solution reveal an explicit choice. */
export function HintLadder({
  hints,
  used,
  revealed,
  onHint,
  onReveal,
  solution,
}: {
  hints: readonly string[];
  used: number;
  revealed: boolean;
  onHint: () => void;
  onReveal: () => void;
  solution: ReactNode;
}) {
  const requested = useRef(false);
  const revealedSolution = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (revealed && requested.current) {
      requested.current = false;
      revealedSolution.current?.focus();
    }
  }, [revealed]);

  return (
    <div className={styles.hints}>
      <div aria-live="polite">
        {used > 0 && (
          <ol>
            {hints.slice(0, used).map((hint, index) => (
              <li key={levels[index]}>
                <strong>{levels[index]}. </strong>
                <TemplateText html={hint} />
              </li>
            ))}
          </ol>
        )}
        {revealed && (
          <div ref={revealedSolution} tabIndex={-1}>
            {solution}
          </div>
        )}
      </div>
      {!revealed &&
        (used < hints.length ? (
          <Button variant="secondary" onClick={onHint}>
            {used === 0 ? 'Show hint' : 'Show next hint'}
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              requested.current = true;
              onReveal();
            }}
            aria-label="Reveal solution for this step (does not count towards mastery)"
          >
            Reveal solution
          </Button>
        ))}
    </div>
  );
}
