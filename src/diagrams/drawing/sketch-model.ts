import { segmentKey } from './voxel-projection.ts';

import type { Point } from '../geometry';
import type { Segment } from './voxel-projection.ts';

export interface SketchPoint {
  column: number;
  row: number;
}

export interface SketchSegment {
  from: SketchPoint;
  to: SketchPoint;
  line: 'visible' | 'hidden' | 'centre';
}
export type SketchLine = SketchSegment['line'];

/** Map grid indices to either a square lattice or a 30° isometric lattice. */
export function latticePoint(
  { column, row }: SketchPoint,
  isometric: boolean,
): Point {
  return isometric
    ? { x: (column * Math.sqrt(3)) / 2, y: row + (column % 2) / 2 }
    : { x: column, y: row };
}

/** Choose the Euclidean nearest grid intersection, including adjacent staggered columns. */
export function snapToGrid(
  point: Point,
  columns: number,
  rows: number,
  isometric: boolean,
): SketchPoint {
  const spacing = latticePoint({ column: 1, row: 0 }, isometric).x;
  const approximate = Math.floor(point.x / spacing);
  let best = { column: 0, row: 0 };
  let distance = Infinity;
  for (const candidate of [approximate, approximate + 1]) {
    const column = Math.max(0, Math.min(columns, candidate));
    const offset = latticePoint({ column, row: 0 }, isometric).y;
    const row = Math.max(0, Math.min(rows, Math.round(point.y - offset)));
    const error = Math.hypot(
      point.x - column * spacing,
      point.y - offset - row,
    );
    if (error < distance) {
      best = { column, row };
      distance = error;
    }
  }
  return best;
}

/** Identify an undirected segment in lattice coordinates, independent of its line type. */
export function sketchKey(segment: Pick<SketchSegment, 'from' | 'to'>) {
  const point = ({ column, row }: SketchPoint): Point => ({
    x: column,
    y: row,
  });
  const endpoints: Segment = {
    from: point(segment.from),
    to: point(segment.to),
  };
  return segmentKey(endpoints);
}
