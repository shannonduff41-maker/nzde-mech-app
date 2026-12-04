import styles from './dashboard.module.css';

import type { UnlockStatus } from '../../engine/mastery/access';

const labels = {
  available: 'No evidence yet',
  locked: 'Locked',
  'in-progress': 'In progress',
  mastered: 'Mastered',
  'needs-refresh': 'Needs refresh',
} satisfies Record<UnlockStatus, string>;

/** Each coloured row carries its name and mastery state as visible text. */
export function OutcomeHeatmap({
  outcomes,
}: {
  outcomes: readonly { id: string; text: string; status: UnlockStatus }[];
}) {
  return (
    <section className={styles.panel} aria-labelledby="outcome-heading">
      <h2 id="outcome-heading">Learning outcomes</h2>
      {outcomes.length ? (
        <ul className={styles.heatmap}>
          {outcomes.map(({ id, text, status }) => (
            <li key={id} data-status={status}>
              <div>
                <strong>{id.split('.').at(-1)}</strong>
                <span>{labels[status]}</span>
              </div>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p>Choose a subject to see its learning outcomes.</p>
      )}
    </section>
  );
}
