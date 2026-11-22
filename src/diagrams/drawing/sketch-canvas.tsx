import { useState } from 'react';

import { useDiagram } from '../diagram-context';
import styles from './sketch-grid.module.css';
import { snapToGrid } from './sketch-model';

import type { SketchPoint } from './sketch-model';

interface SketchCanvasProps {
  columns: number;
  rows: number;
  isometric: boolean;
  title: string;
  instructions: string;
  cursor: SketchPoint;
  move: (point: SketchPoint) => void;
  place: (point: SketchPoint) => void;
  cancel: () => void;
  undo: () => void;
}

const movement: Record<string, SketchPoint> = {
  ArrowLeft: { column: -1, row: 0 },
  ArrowRight: { column: 1, row: 0 },
  ArrowUp: { column: 0, row: 1 },
  ArrowDown: { column: 0, row: -1 },
};

/** Keep pointer and keyboard interactions on a native HTML control above the drawing. */
export function SketchCanvas({
  columns,
  rows,
  isometric,
  title,
  instructions,
  cursor,
  move,
  place,
  cancel,
  undo,
}: SketchCanvasProps) {
  const { map, scale, frame } = useDiagram();
  const origin = map({ x: 0, y: 0 });
  const [pressed, setPressed] = useState<SketchPoint | null>(null);
  return (
    <button
      type="button"
      className={styles.canvas}
      aria-label={`Draw on ${title.toLowerCase()}`}
      aria-describedby={instructions}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        setPressed(
          snapToGrid(
            {
              x:
                (((event.clientX - box.left) * frame.width) / box.width -
                  origin.x) /
                scale,
              y:
                (origin.y -
                  ((event.clientY - box.top) * frame.height) / box.height) /
                scale,
            },
            columns,
            rows,
            isometric,
          ),
        );
      }}
      onPointerCancel={() => {
        setPressed(null);
      }}
      onClick={(event) => {
        place(event.detail === 0 ? cursor : (pressed ?? cursor));
        setPressed(null);
      }}
      onKeyDown={(event) => {
        const delta = movement[event.key];
        if (delta) {
          event.preventDefault();
          move({
            column: Math.max(
              0,
              Math.min(columns, cursor.column + delta.column),
            ),
            row: Math.max(0, Math.min(rows, cursor.row + delta.row)),
          });
        } else if (event.key === 'Escape') {
          event.preventDefault();
          cancel();
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          undo();
        }
      }}
    />
  );
}
