import styles from './practice.module.css';
import { TemplateText } from '../lesson/template-text';

/** Present the authored reasoning before the model answer for a step. */
export function WorkedSolution({
  answer,
  html,
}: {
  answer: string;
  html: string;
}) {
  return (
    <div className={styles.solution}>
      <p>
        <strong>Worked solution</strong>
      </p>
      <p>
        <TemplateText html={html} />
      </p>
      {answer && (
        <p>
          <strong>Answer </strong>
          {answer}
        </p>
      )}
    </div>
  );
}
