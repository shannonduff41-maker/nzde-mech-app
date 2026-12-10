import constants from '../../../content/_shared/constants.json';
import { DiagramData } from '../../diagrams/mechanics/diagram-data';

import type { Constants } from '../../content/schema';

const tables: Constants['tables'] = constants.tables;

/** Show shared reference values at their data-sheet precision. */
export function PropertyTable({
  name,
  caption,
  label,
  props,
}: {
  name: string;
  caption: string;
  label: string;
  props: Record<string, string>;
}) {
  const table = Object.hasOwn(tables, name) ? tables[name] : undefined;
  if (!table) return null;
  return (
    <DiagramData
      title={caption}
      summary={label}
      columns={Object.values(props)}
      rows={table.rows.map((row) =>
        Object.keys(props).map((column) => String(row[column] ?? '')),
      )}
    />
  );
}
