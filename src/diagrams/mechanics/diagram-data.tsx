import styles from './mechanics.module.css';

/** Offer the diagram’s ordered numeric data using native disclosure and table semantics. */
export function DiagramData({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <details className={styles.data}>
      <summary>Show data table</summary>
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, col) =>
                col === 0 ? (
                  <th scope="row" key={col}>
                    {cell}
                  </th>
                ) : (
                  <td key={col}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
