import styles from './exam.module.css';
import { StudyLink } from '../../ui/components/study-link';

import type { AssessmentSource } from './loader';

/** Let a learner choose a different question for a separate mini-mock. */
export function MiniMockQuestions({ source }: { source: AssessmentSource }) {
  const { mini, exam, miniQuery } = source;
  if (!mini || !exam || exam.sections.length < 2) return null;
  return (
    <nav aria-label="Mini-mock questions" className={styles.toolbar}>
      {exam.sections.map(({ id, title }) => (
        <StudyLink
          key={id}
          to={`?${miniQuery}question=${encodeURIComponent(id)}`}
          status={id === mini.id ? 'Selected' : 'Choose'}
        >
          {title}
        </StudyLink>
      ))}
    </nav>
  );
}
