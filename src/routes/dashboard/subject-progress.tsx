import styles from './dashboard.module.css';
import { StudyLink } from '../../ui/components/study-link';
import { studyStatusLabels } from '../study-gates';

import type { subjectProgress } from './dashboard-data';

const percent = new Intl.NumberFormat('en-NZ', {
  style: 'percent',
  maximumFractionDigits: 1,
});

function completion(completed: number, total: number) {
  // Keep 100% for actual completion, even if the ratio would round up.
  return percent.format(
    total ? Math.floor((completed * 1000) / total) / 1000 : 0,
  );
}

export function SubjectProgress({
  progress,
}: {
  progress: ReturnType<typeof subjectProgress>;
}) {
  return (
    <section className={styles.panel} aria-labelledby="subject-progress">
      <h2 id="subject-progress">Study progress</h2>
      <p className={styles.metric}>
        {completion(progress.completed, progress.total)} complete overall
      </p>
      <progress
        className={styles.progress}
        aria-label="Overall lesson progress"
        value={progress.completed}
        max={progress.total || 1}
      />
      <p>
        Progress counts lessons marked complete out of all published lessons.
      </p>
      <ul className={styles.tiles}>
        {progress.tiles.map(({ code, title, status, completed, total }) => (
          <li key={code} className={styles.subjectTile}>
            <StudyLink to={`/p/${code}`} status={studyStatusLabels[status]}>
              {title}
            </StudyLink>
            <p>
              {total
                ? `${completion(completed, total)} complete · ${String(completed)} of ${String(total)} lessons`
                : 'Lessons in development'}
            </p>
            <progress
              className={styles.progress}
              aria-label={`${title} lesson progress`}
              value={completed}
              max={total || 1}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
