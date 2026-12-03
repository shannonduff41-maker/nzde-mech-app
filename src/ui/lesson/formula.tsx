import styles from './lesson.module.css';

import type { ReactNode } from 'react';

export interface FormulaSymbol {
  unit: string;
  meaning: string;
  label?: string;
}

/** Present a compiled equation with definitions and upright SI units. */
export function Formula({
  id,
  symbols,
  children,
}: {
  id: string;
  tex: string;
  symbols: Record<string, string | FormulaSymbol>;
  children: ReactNode;
}) {
  const rows = Object.entries(symbols);
  const hasMeanings = rows.some(
    ([, definition]) => typeof definition !== 'string',
  );
  return (
    <section
      id={id}
      className={styles.formula}
      aria-label="Formula and symbols"
    >
      <div
        className={styles.equation}
        role="region"
        aria-label="Equation, scrolls sideways"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users need to reach the horizontal scroll region.
        tabIndex={0}
      >
        {children}
      </div>
      <table>
        <caption>Symbols and units</caption>
        <thead>
          <tr>
            <th scope="col">Symbol</th>
            {hasMeanings && <th scope="col">Meaning</th>}
            <th scope="col">SI unit</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([symbol, definition]) => (
            <tr key={symbol}>
              <th scope="row">
                <var>
                  {typeof definition === 'string'
                    ? symbol
                    : (definition.label ?? symbol)}
                </var>
              </th>
              {hasMeanings && (
                <td>{typeof definition !== 'string' && definition.meaning}</td>
              )}
              <td>
                {typeof definition === 'string' ? definition : definition.unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
