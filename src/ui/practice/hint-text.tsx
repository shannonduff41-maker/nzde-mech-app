import styles from './practice.module.css';
import { TemplateText } from '../lesson/template-text';

/** Keep a long substitution readable at narrow widths and keyboard accessible. */
export function HintText({ html }: { html: string }) {
  if (!html.includes('<math ')) return <TemplateText html={html} />;
  return (
    <div
      className={styles.hintEquation}
      role="region"
      aria-label="Hint equation, scrolls sideways if needed"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users need to reach the scrollable equation.
      tabIndex={0}
    >
      <TemplateText html={html} />
    </div>
  );
}
