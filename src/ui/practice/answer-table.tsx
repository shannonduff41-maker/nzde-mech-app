import { Fragment } from 'react';

import styles from './practice.module.css';

import type { PracticePresentation } from '../../content/practice';
import type { ReactNode } from 'react';

/** Lay out independently marked answer steps in their authored rows and columns. */
export function AnswerTable({
  table,
  steps,
}: {
  table: PracticePresentation['table'];
  steps: ({ id: string; content: ReactNode } | null)[];
}) {
  if (!table)
    return steps.map(
      (step) => step && <Fragment key={step.id}>{step.content}</Fragment>,
    );
  const cells = new Map(
    steps.flatMap((step) => (step ? [[step.id, step.content]] : [])),
  );
  return (
    <div
      className={styles.answerTable}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The table can scroll horizontally on a phone.
      tabIndex={0}
      role="region"
      aria-label={table.caption}
    >
      <table>
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            <td />
            {table.columns.map((column, i) => (
              <th scope="col" key={i}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map(({ label, cells: row }, i) => (
            <tr key={i}>
              <th scope="row">{label}</th>
              {row.map((cell, j) => (
                <td key={j}>
                  {typeof cell === 'string' ? cell : cells.get(cell.step)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
