import styles from './dashboard.module.css';
import { Badge } from '../../ui/components/badge';
import { StudyLink } from '../../ui/components/study-link';
import { studyStatusLabels } from '../study-gates';

import type { creditTracker } from './dashboard-data';
import type { UnlockStatus } from '../../engine/mastery/access';

export function CreditTracker({
  tracker,
  outcomeStatus,
}: {
  tracker: ReturnType<typeof creditTracker>;
  outcomeStatus: ReadonlyMap<string, UnlockStatus>;
}) {
  return (
    <section className={styles.panel} aria-labelledby="credit-tracker">
      <h2 id="credit-tracker">Credit tracker</h2>
      <p className={styles.metric}>
        {tracker.earned} of {tracker.total} credits
      </p>
      {tracker.total > 0 && (
        <progress
          className={styles.progress}
          aria-label="Credit progress"
          value={tracker.earned}
          max={tracker.total}
        />
      )}
      <p>
        {tracker.officialCredits} officially passed · {tracker.masteredCredits}{' '}
        mastered in the app
      </p>
      <ol className={styles.tiles}>
        {tracker.tiles.map(
          ({ code, title, status, credits, earned, official, outcomes }) => (
            <li key={code}>
              <StudyLink to={`/p/${code}`} className={styles.tile}>
                <span className={styles.tileCode}>
                  {code.replace(/d$/u, '')}
                </span>
                <span>{title}</span>
                <span className={styles.chips}>
                  <Badge>{studyStatusLabels[status]}</Badge>
                  {official && <Badge>Passed officially</Badge>}
                </span>
                <small>
                  {earned}/{credits} credits ·{' '}
                  {
                    outcomes.filter(
                      ({ id }) => outcomeStatus.get(id) === 'mastered',
                    ).length
                  }
                  /{outcomes.length} outcomes mastered
                </small>
              </StudyLink>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
