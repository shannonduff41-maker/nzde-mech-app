import { useId, useState } from 'react';

import { Diagram } from '../diagram';
import { Dot, WorldLabel } from '../drawing';
import { SketchCanvas } from './sketch-canvas';
import styles from './sketch-grid.module.css';
import { latticePoint, sketchKey } from './sketch-model';
import { ForceArrow } from '../primitives/force-arrow';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { SketchLine, SketchPoint, SketchSegment } from './sketch-model';

export interface SketchGridProps {
  mode: DiagramMode;
  columns?: number;
  rows?: number;
  title?: string;
  lineTypes?: readonly SketchLine[];
  removeSegments?: boolean;
  axes?: { horizontal: string; vertical: string };
  forceOrigin?: SketchPoint;
  /** Current drawing. Omit for an editor that manages its own sketch. */
  segments?: readonly SketchSegment[];
  onChange?: (segments: readonly SketchSegment[]) => void;
  /** Optional reference drawing, shown only when requested by the learner. */
  reference?: readonly SketchSegment[];
}

const names: Record<SketchLine, string> = {
  visible: 'Visible',
  hidden: 'Hidden',
  centre: 'Centre',
};
const same = (a: SketchPoint, b: SketchPoint) =>
  a.column === b.column && a.row === b.row;
const gridPosition = ({ column, row }: SketchPoint) =>
  `column ${String(column)}, row ${String(row)}`;

interface Edit {
  before: readonly SketchSegment[];
  after: readonly SketchSegment[];
}

/** Render a snapping, two-point sketch editor with mouse, touch and keyboard input. */
export function SketchGrid({
  mode,
  columns = 6,
  rows = 5,
  title = 'Sketch grid',
  lineTypes = ['visible', 'hidden', 'centre'],
  removeSegments = false,
  axes,
  forceOrigin,
  segments,
  onChange,
  reference,
  isometric,
}: SketchGridProps & { isometric: boolean }) {
  if (
    ![columns, rows].every(
      (size) => Number.isInteger(size) && size > 0 && size <= 30,
    )
  ) {
    throw new RangeError(
      'Sketch grids require between 1 and 30 rows and columns.',
    );
  }

  const instructions = useId();
  const [local, setLocal] = useState<readonly SketchSegment[]>([]);
  const [history, setHistory] = useState<readonly Edit[]>([]);
  const [cursor, setCursor] = useState<SketchPoint>(
    forceOrigin ?? { column: 0, row: 0 },
  );
  const [start, setStart] = useState<SketchPoint | null>(null);
  const [line, setLine] = useState<SketchLine>('visible');
  const [showReference, setShowReference] = useState(false);
  const sketch = segments ?? local;
  const keyOf = ({ from, to }: Pick<SketchSegment, 'from' | 'to'>) =>
    forceOrigin
      ? `${gridPosition(from)} to ${gridPosition(to)}`
      : sketchKey({ from, to });
  const last = history.at(-1);
  const canUndo =
    last !== undefined &&
    last.after.length === sketch.length &&
    last.after.every((segment, index) => {
      const current = sketch[index];
      return (
        current &&
        current.line === segment.line &&
        keyOf(current) === keyOf(segment)
      );
    });
  const point = (value: SketchPoint) => latticePoint(value, isometric);
  const position = ({ column, row }: SketchPoint) =>
    axes
      ? `${String(column)} s, ${String(row)} m/s`
      : gridPosition({ column, row });
  const nodes = Array.from(
    { length: (columns + 1) * (rows + 1) },
    (_, index) => ({
      column: Math.floor(index / (rows + 1)),
      row: index % (rows + 1),
    }),
  );

  function update(next: readonly SketchSegment[]) {
    if (segments === undefined) setLocal(next);
    onChange?.(next);
  }

  function edit(next: readonly SketchSegment[]) {
    setHistory([...(canUndo ? history : []), { before: sketch, after: next }]);
    update(next);
  }

  function undo() {
    setStart(null);
    if (canUndo) {
      setHistory(history.slice(0, -1));
      update(last.before);
    }
  }

  function place(end: SketchPoint) {
    setCursor(end);
    if (!start) {
      setStart(end);
      return;
    }
    setStart(null);
    if (same(start, end)) return;
    const next = { from: start, to: end, line };
    edit([...sketch.filter((segment) => keyOf(segment) !== keyOf(next)), next]);
  }

  return (
    <div className={styles.editor}>
      <Diagram
        title={title}
        description={
          axes
            ? `${axes.horizontal}, 0 to ${String(columns)}. ${axes.vertical}, 0 to ${String(rows)}. Each interval is one unit. ${String(sketch.length)} drawn segments.`
            : `${isometric ? 'Staggered isometric lattice marked with 30-degree axes' : 'Square orthographic lattice'}. ${String(columns + 1)} columns and ${String(rows + 1)} rows. ${String(sketch.length)} drawn segments.`
        }
        mode={mode}
        width={480}
        height={forceOrigin ? 480 : 300}
        padding={axes ? 44 : 21}
        world={{
          x: 0,
          y: 0,
          width: point({ column: columns, row: 0 }).x,
          height: rows + (isometric ? 0.5 : 0),
        }}
        overlay={
          <SketchCanvas
            {...{
              columns,
              rows,
              isometric,
              title,
              instructions,
              cursor,
              place,
              undo,
            }}
            move={setCursor}
            cancel={() => {
              setStart(null);
            }}
          />
        }
      >
        {axes && (
          <>
            <WorldPath
              points={[
                { x: 0, y: rows },
                { x: 0, y: 0 },
                { x: columns, y: 0 },
              ]}
            />
            <WorldLabel
              at={{ x: columns / 2, y: rows }}
              dy={-19}
              text={axes.vertical}
            />
            <WorldLabel
              at={{ x: columns / 2, y: 0 }}
              dy={36}
              text={axes.horizontal}
            />
            {Array.from(
              { length: columns + 1 },
              (_, x) =>
                (x % 2 === 0 || x === columns) && (
                  <WorldLabel
                    key={x}
                    at={{ x, y: 0 }}
                    dy={17}
                    text={String(x)}
                  />
                ),
            )}
            {Array.from({ length: rows / 2 }, (_, i) => (i + 1) * 2).map(
              (y) => (
                <WorldLabel
                  key={y}
                  at={{ x: 0, y }}
                  dx={-17}
                  text={String(y)}
                />
              ),
            )}
          </>
        )}
        {nodes.map(({ column, row }) => {
          const from = point({ column, row });
          const forward = isometric
            ? [row, row + (column % 2 ? 1 : -1)]
            : [row];
          return (
            <g key={`${String(column)},${String(row)}`}>
              {row < rows && (
                <WorldPath
                  points={[from, point({ column, row: row + 1 })]}
                  dash="grid"
                  weight="thin"
                />
              )}
              {column < columns &&
                forward
                  .filter((next) => next >= 0 && next <= rows)
                  .map((next) => (
                    <WorldPath
                      key={next}
                      points={[from, point({ column: column + 1, row: next })]}
                      dash="grid"
                      weight="thin"
                    />
                  ))}
            </g>
          );
        })}
        {showReference &&
          reference?.map(({ from, to }) => (
            <WorldPath
              key={keyOf({ from, to })}
              points={[point(from), point(to)]}
              dash="centre"
              weight="thin"
            />
          ))}
        {forceOrigin && <Dot at={point(forceOrigin)} />}
        {sketch.map(({ from, to, line }) =>
          forceOrigin ? (
            <ForceArrow
              key={keyOf({ from, to })}
              from={point(from)}
              to={point(to)}
            />
          ) : (
            <WorldPath
              key={keyOf({ from, to })}
              points={[point(from), point(to)]}
              weight={line === 'visible' ? 'heavy' : 'medium'}
              {...(line === 'visible' ? {} : { dash: line })}
            />
          ),
        )}
        {start && (
          <WorldPath
            points={[point(start), point(cursor)]}
            weight="thin"
            dash="axis"
          />
        )}
        <Dot at={point(cursor)} open={start !== null} />
      </Diagram>
      <p id={instructions}>
        {forceOrigin
          ? 'Tap the centre knot, then tap a point in the direction of the force. '
          : 'Tap two points to draw. '}
        On a keyboard, move with arrow keys and press Enter or Space at each
        point. Escape cancels. Backspace undoes.
      </p>
      <div className={styles.controls}>
        {!axes && !forceOrigin && (
          <fieldset className={styles.lineTypes}>
            <legend>Line type</legend>
            {lineTypes.map((type) => (
              <label key={type}>
                <input
                  type="radio"
                  name={`${instructions}-line`}
                  value={type}
                  checked={line === type}
                  onChange={() => {
                    setLine(type);
                  }}
                />
                {names[type]}
              </label>
            ))}
          </fieldset>
        )}
        <button type="button" onClick={undo} disabled={!canUndo && !start}>
          Undo
        </button>
        <button
          type="button"
          onClick={() => {
            setStart(null);
            edit([]);
          }}
          disabled={!sketch.length}
        >
          Clear
        </button>
        {reference && (
          <label>
            <input
              type="checkbox"
              checked={showReference}
              onChange={(event) => {
                setShowReference(event.currentTarget.checked);
              }}
            />
            Show reference
          </label>
        )}
      </div>
      <p role="status">
        {position(cursor)}.{' '}
        {start
          ? `Start at ${position(start)}. Choose an endpoint.`
          : 'Choose a start point.'}{' '}
        {sketch.length} {sketch.length === 1 ? 'segment' : 'segments'}.
      </p>
      {sketch.length > 0 && (
        <details>
          <summary>Drawn segments</summary>
          <ol>
            {sketch.map(({ from, to, line }) => (
              <li key={keyOf({ from, to })}>
                {forceOrigin ? 'Force arrow' : axes ? 'Line' : names[line]} from{' '}
                {position(from)} to {position(to)}.
                {removeSegments && (
                  <button
                    type="button"
                    aria-label={`Remove ${names[line].toLowerCase()} segment from ${position(from)} to ${position(to)}`}
                    onClick={() => {
                      const key = keyOf({ from, to });
                      edit(sketch.filter((segment) => keyOf(segment) !== key));
                    }}
                  >
                    Remove segment
                  </button>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
