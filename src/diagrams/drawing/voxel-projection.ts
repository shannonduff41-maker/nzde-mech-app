import type { Point } from '../geometry';

/** Lower-front-left corner of a unit cube. x points right, y back, and z up. */
export interface Voxel extends Point {
  z: number;
}

export interface Segment {
  from: Point;
  to: Point;
}

export interface ProjectedEdge extends Segment {
  hidden: boolean;
}

export type OrthographicView = 'front' | 'top' | 'right';
type Axis = keyof Voxel;
interface SolidEdge {
  from: Voxel;
  to: Voxel;
}

const axes: readonly Axis[] = ['x', 'y', 'z'];
const directions: Record<
  OrthographicView,
  { horizontal: Axis; vertical: Axis; depth: Axis; side: number }
> = {
  front: { horizontal: 'x', vertical: 'z', depth: 'y', side: -1 },
  top: { horizontal: 'x', vertical: 'y', depth: 'z', side: 1 },
  right: { horizontal: 'y', vertical: 'z', depth: 'x', side: 1 },
};

function voxelKey({ x, y, z }: Voxel) {
  return `${String(x)},${String(y)},${String(z)}`;
}

function pointKey({ x, y }: Point) {
  return `${String(x)},${String(y)}`;
}

/** Identify the same sketch segment in either drawing direction. */
export function segmentKey({ from, to }: Segment) {
  return [pointKey(from), pointKey(to)].sort().join('/');
}

function solid(voxels: readonly Voxel[]) {
  const cells = new Map(
    voxels.map((voxel) => {
      if (!axes.every((axis) => Number.isSafeInteger(voxel[axis]))) {
        throw new RangeError('Voxel corners must have integer coordinates.');
      }
      return [voxelKey(voxel), voxel];
    }),
  );
  const edges = new Map<string, SolidEdge>();
  for (const cell of cells.values()) {
    for (const [axis, u, v] of [
      ['x', 'y', 'z'],
      ['y', 'x', 'z'],
      ['z', 'x', 'y'],
    ] satisfies readonly [Axis, Axis, Axis][]) {
      for (const i of [0, 1]) {
        for (const j of [0, 1]) {
          const from = { ...cell, [u]: cell[u] + i, [v]: cell[v] + j };
          const to = { ...from, [axis]: from[axis] + 1 };
          const occupied = [0, 1, 2, 3].map((quadrant) =>
            cells.has(
              voxelKey({
                ...from,
                [u]: from[u] - (quadrant % 2),
                [v]: from[v] - Math.floor(quadrant / 2),
              }),
            ),
          );
          const count = occupied.filter(Boolean).length;
          // Two adjacent cubes have a flat face across this seam. Diagonals still form edges.
          if (
            count === 1 ||
            count === 3 ||
            (count === 2 && occupied[0] === occupied[3])
          ) {
            edges.set(`${voxelKey(from)}/${voxelKey(to)}`, { from, to });
          }
        }
      }
    }
  }
  return { cells, edges: [...edges.values()] };
}

/** Project unit edges, giving a visible edge precedence over any coincident hidden edge. */
export function orthographicEdges(
  voxels: readonly Voxel[],
  view: OrthographicView,
): ProjectedEdge[] {
  const { horizontal, vertical, depth, side } = directions[view];
  const { cells, edges } = solid(voxels);
  const nearest = new Map<string, number>();
  const project = (point: Voxel): Point => ({
    x: point[horizontal],
    y: point[vertical],
  });
  for (const cell of cells.values()) {
    const key = pointKey(project(cell));
    const face = side * cell[depth] + (side === 1 ? 1 : 0);
    nearest.set(key, Math.max(nearest.get(key) ?? -Infinity, face));
  }
  const result = new Map<string, ProjectedEdge>();
  for (const edge of edges) {
    const from = project(edge.from);
    const to = project(edge.to);
    if (from.x === to.x && from.y === to.y) continue;
    const adjacent =
      from.x === to.x
        ? { x: from.x - 1, y: from.y }
        : { x: from.x, y: from.y - 1 };
    const front = Math.max(
      nearest.get(pointKey(from)) ?? -Infinity,
      nearest.get(pointKey(adjacent)) ?? -Infinity,
    );
    const hidden = side * edge.from[depth] < front;
    const key = segmentKey({ from, to });
    if (!result.has(key) || !hidden) result.set(key, { from, to, hidden });
  }
  return [...result.values()];
}

const cosine = Math.sqrt(3) / 2;

/** Project onto 30° isometric axes looking from front, right and above. */
export function isometricPoint({ x, y, z }: Voxel): Point {
  return { x: (x + y) * cosine, y: z + (y - x) / 2 };
}

function occludes(cell: Voxel, midpoint: Voxel) {
  // Intersect the sight ray (1, −1, 1) with the open interior of the cube.
  const near = Math.max(
    cell.x - midpoint.x,
    midpoint.y - cell.y - 1,
    cell.z - midpoint.z,
    0,
  );
  const far = Math.min(
    cell.x + 1 - midpoint.x,
    midpoint.y - cell.y,
    cell.z + 1 - midpoint.z,
  );
  return far > near;
}

/** Project visible isometric edges. Projected unit edges can only meet at lattice points or coincide. */
export function isometricEdges(voxels: readonly Voxel[]): Segment[] {
  const { cells, edges } = solid(voxels);
  const occupied = [...cells.values()];
  const result = new Map<string, Segment>();
  for (const { from, to } of edges) {
    const midpoint = {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      z: (from.z + to.z) / 2,
    };
    if (occupied.some((cell) => occludes(cell, midpoint))) continue;
    const edge = { from: isometricPoint(from), to: isometricPoint(to) };
    result.set(segmentKey(edge), edge);
  }
  return [...result.values()];
}
