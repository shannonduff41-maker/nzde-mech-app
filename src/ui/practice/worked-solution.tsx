import { CalculatorSteps } from './calculator-steps';
import styles from './practice.module.css';
import { TemplateText } from '../lesson/template-text';

import type { CalculatorEntry } from '../../content/schema/calculator';

/** Present the authored reasoning before the model answer for a step. */
export function WorkedSolution({
  answer,
  html,
  calc,
}: {
  answer: string;
  html: string;
  calc?: CalculatorEntry[] | undefined;
}) {
  return (
    <div className={styles.solution}>
      <p>
        <strong>Worked solution</strong>
      </p>
      <p>
        <TemplateText html={html} />
      </p>
      {calc && <CalculatorSteps entries={calc} />}
      {answer && (
        <p>
          <strong>Answer </strong>
          {answer}
        </p>
      )}
    </div>
  );
}
