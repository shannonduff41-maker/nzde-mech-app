import styles from './dashboard.module.css';
import { lessonPath } from './loader';
import { StudyLink } from '../../ui/components/study-link';

import type { loadDashboard } from './loader';

export function CurrentPaper({
  current,
}: {
  current: Awaited<ReturnType<typeof loadDashboard>>['current'];
}) {
  const outcomes = current?.outcomes ?? [];
  const mastered = outcomes.filter(
    ({ status }) => status === 'mastered',
  ).length;
  return (
    <section className={styles.panel} aria-labelledby="current-paper">
      <h2 id="current-paper">Current subject</h2>
      {current ? (
        <>
          <h3>{current.paper.title}</h3>
          <div className={styles.chips}>
            <span>
              {mastered} of {outcomes.length} outcomes mastered
              {outcomes.length > 0 &&
                ` (${String(Math.round((mastered * 100) / outcomes.length))}%)`}
            </span>
          </div>
          {current.paper.assessment.some(({ kind }) => kind === 'exam') && (
            <p>
              {current.mock
                ? `Exam readiness estimate: ${String(Math.round(current.mock.percent))}% on your latest mock.`
                : 'Exam readiness will appear after your first completed mock.'}
            </p>
          )}
          {current.next ? (
            <StudyLink to={lessonPath(current.next.id)} status="Next lesson">
              {current.next.title}
            </StudyLink>
          ) : (
            <StudyLink
              to={`/p/${current.paper.code}`}
              status={current.module ? 'Study' : 'Outline'}
            >
              Open subject
            </StudyLink>
          )}
          {current.hasMock && (
            <div className={styles.chips}>
              <StudyLink to={`/exam/${current.paper.code}/mini`} status="Timed">
                Mini-mock
              </StudyLink>
              <StudyLink
                to={`/exam/${current.paper.code}/generated`}
                status="Timed"
              >
                Full mock
              </StudyLink>
            </div>
          )}
        </>
      ) : (
        <>
          <p>You’re up to date with the subjects currently open to you.</p>
          <StudyLink to="/study" status="Study">
            Browse subjects
          </StudyLink>
        </>
      )}
    </section>
  );
}
