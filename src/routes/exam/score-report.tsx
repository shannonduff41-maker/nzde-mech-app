import styles from './exam.module.css';

import type { Score } from '../../engine/exams/report';
import type { AssessmentDraft } from '../../storage/assessment';

const format = new Intl.NumberFormat('en-NZ', {
  maximumFractionDigits: 2,
  useGrouping: false,
});

/** Format marked totals and pacing for the result table. */
export function displayScore(value: number) {
  return format.format(value);
}

function elapsed(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${String(Math.floor(seconds / 60))} min ${String(seconds % 60)} s`;
}

function ScoreTable({
  title,
  rows,
  names,
}: {
  title: string;
  rows: (Score & { id: string })[];
  names: ReadonlyMap<string, string>;
}) {
  return (
    <table className={styles.scores}>
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Marks</th>
          <th scope="col">Time</th>
          <th scope="col">Time per mark</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, awarded, max, durationMs }) => (
          <tr key={id}>
            <th scope="row">{names.get(id) ?? id}</th>
            <td>
              {displayScore(awarded)} / {displayScore(max)}
            </td>
            <td>{elapsed(durationMs)}</td>
            <td>
              {max > 0 ? `${displayScore(durationMs / 1000 / max)} s` : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Describe the finished sitting's awarded marks and elapsed writing time. */
export function ScoreReport({
  session,
  sectionNames,
}: {
  session: AssessmentDraft['session'];
  sectionNames: ReadonlyMap<string, string>;
}) {
  const report = session.report;
  if (!report) return null;
  const { awarded, max, durationMs } = report.total;
  const percent = Math.min(100, (awarded / max) * 100);
  const uncounted = Math.max(
    0,
    (session.lockedAt ?? session.readingEndsAt) -
      session.readingEndsAt -
      durationMs,
  );
  return (
    <section className={styles.report} aria-labelledby="assessment-result">
      <h2 id="assessment-result" tabIndex={-1}>
        Results
      </h2>
      <p className={styles.total}>
        <strong>
          {displayScore(awarded)} / {displayScore(max)} marks
        </strong>{' '}
        · {displayScore(percent)}%
      </p>
      {session.checkpointPass !== undefined && (
        <p>
          <strong>
            {percent >= session.checkpointPass
              ? 'Checkpoint passed'
              : 'Checkpoint below pass threshold'}
          </strong>{' '}
          · Pass mark {displayScore(session.checkpointPass)}%
        </p>
      )}
      <p>
        Time per mark uses available marks. Writing time is assigned to the
        question that was open, including time away.
      </p>
      <p>
        Counted writing time {elapsed(durationMs)}
        {uncounted > 0 && <> · Other sections {elapsed(uncounted)}</>}
      </p>
      <ScoreTable
        title="By section"
        rows={report.sections}
        names={sectionNames}
      />
      <ScoreTable
        title="By learning outcome"
        rows={report.outcomes}
        names={
          new Map(
            report.outcomes.map(({ id }) => [id, id.split('.').at(-1) ?? id]),
          )
        }
      />
      <p>Each question contributes to its first mapped learning outcome.</p>
    </section>
  );
}
