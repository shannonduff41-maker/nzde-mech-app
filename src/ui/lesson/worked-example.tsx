import { useId, useState } from 'react';

import { Figure } from './figure';
import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
import { TemplateText } from './template-text';
import { Button } from '../components/button';
import { CalculatorSteps } from '../practice/calculator-steps';

/** Reveal the verified worked solution one step at a time. */
export function WorkedExample({
  template,
  seed,
}: {
  template: string;
  seed: number;
}) {
  const { lesson } = useLesson();
  const id = useId();
  const [revealed, setRevealed] = useState(0);
  const example = lesson.examples[`${template}:${String(seed)}`];
  if (!example) return <p>This worked example is unavailable.</p>;
  return (
    <section className={styles.worked} aria-labelledby={id}>
      <h2 id={id}>Worked example</h2>
      <p>
        <TemplateText html={example.stemHtml} />
      </p>
      {example.diagram && <Figure {...example.diagram} />}
      <ol className={styles.steps}>
        {example.steps.map(
          ({ id, promptHtml, solutionHtml, answer, calc }, i) => (
            <li key={id}>
              <p>
                <strong>
                  <TemplateText html={promptHtml} />
                </strong>
              </p>
              {i < revealed && (
                <div className={styles.solution}>
                  <p>
                    <TemplateText html={solutionHtml} />
                  </p>
                  {calc && <CalculatorSteps entries={calc} />}
                  {answer && (
                    <p>
                      <strong>Answer</strong> <output>{answer}</output>
                    </p>
                  )}
                </div>
              )}
            </li>
          ),
        )}
      </ol>
      <p className={styles.srOnly} role="status">
        {revealed > 0 &&
          `Step ${String(revealed)} of ${String(example.steps.length)} revealed.`}
      </p>
      <Button
        variant="secondary"
        onClick={() => {
          setRevealed(revealed === example.steps.length ? 0 : revealed + 1);
        }}
      >
        {revealed === example.steps.length
          ? 'Hide solution'
          : `Reveal step ${String(revealed + 1)}`}
      </Button>
    </section>
  );
}
