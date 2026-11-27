import { z } from 'zod';

import { bounds } from './solids.ts';
import { orthographicEdges } from '../../../../src/diagrams/drawing/voxel-projection.ts';

import type { SketchSegment } from '../../../../src/diagrams/drawing/sketch-model.ts';
import type {
  OrthographicView,
  Voxel,
} from '../../../../src/diagrams/drawing/voxel-projection.ts';

export const views = ['front', 'top', 'right'] satisfies OrthographicView[];
export const SketchPoint = z.strictObject({
  column: z.int().min(0).max(5),
  row: z.int().min(0).max(4),
});
const Lines = z
  .array(
    z.strictObject({
      from: SketchPoint,
      to: SketchPoint,
      line: z.enum(['visible', 'hidden', 'centre']),
    }),
  )
  .max(128);
export const ViewResponses = z.strictObject({
  front: Lines,
  top: Lines,
  right: Lines,
});
export type ViewResponses = z.infer<typeof ViewResponses>;

function ordered(edges: SketchSegment[]) {
  return edges.sort(
    (a, b) =>
      a.from.column - b.from.column ||
      a.from.row - b.from.row ||
      a.to.column - b.to.column ||
      a.to.row - b.to.row,
  );
}

function project(
  voxels: readonly Voxel[],
  view: OrthographicView,
  showHidden: boolean,
) {
  return ordered(
    orthographicEdges(voxels, view)
      .filter(({ hidden }) => showHidden || !hidden)
      .map(({ from, to, hidden }) => ({
        from: { column: from.x, row: from.y },
        to: { column: to.x, row: to.y },
        line: hidden ? 'hidden' : 'visible',
      })),
  );
}

export function projectViews(
  voxels: readonly Voxel[],
  showHidden: boolean,
): ViewResponses {
  return {
    front: project(voxels, 'front', showHidden),
    top: project(voxels, 'top', showHidden),
    right: project(voxels, 'right', showHidden),
  };
}

/** Scan the two half-grid rays flanking each candidate projected unit segment.
 * A depth-plane crossing bends the boundary when exactly one side changes, or
 * when material swaps sides. The first face reached by either ray masks later bends.
 */
function cast(
  columns: number,
  rows: number,
  depth: number,
  hit: (u: number, v: number, d: number) => boolean,
  showHidden: boolean,
) {
  const result: SketchSegment[] = [];
  for (const horizontal of [true, false]) {
    for (let u = 0; u <= columns - Number(horizontal); u++) {
      for (let v = 0; v <= rows - Number(!horizontal); v++) {
        let nearA = false;
        let nearB = false;
        let masked = false;
        for (let d = 0; d <= depth; d++) {
          const nextA = d < depth && hit(u, v, d);
          const nextB =
            d < depth &&
            hit(u - Number(!horizontal), v - Number(horizontal), d);
          if (
            (nextA !== nearA || nextB !== nearB) &&
            !(nextA === nextB && nearA === nearB)
          ) {
            if (showHidden || !masked) {
              result.push({
                from: { column: u, row: v },
                to: {
                  column: u + Number(horizontal),
                  row: v + Number(!horizontal),
                },
                line: masked ? 'hidden' : 'visible',
              });
            }
            break;
          }
          masked ||= nextA || nextB;
          [nearA, nearB] = [nextA, nextB];
        }
      }
    }
  }
  return ordered(result);
}

export function rayCastViews(
  voxels: readonly Voxel[],
  showHidden: boolean,
): ViewResponses {
  const { width, depth, height } = bounds(voxels);
  const cells = new Uint8Array(width * depth * height);
  for (const { x, y, z } of voxels) cells[x + width * (y + depth * z)] = 1;
  const filled = (x: number, y: number, z: number) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < depth &&
    z >= 0 &&
    z < height &&
    cells[x + width * (y + depth * z)] === 1;
  return {
    front: cast(width, height, depth, (u, v, d) => filled(u, d, v), showHidden),
    top: cast(
      width,
      depth,
      height,
      (u, v, d) => filled(u, v, height - 1 - d),
      showHidden,
    ),
    right: cast(
      depth,
      height,
      width,
      (u, v, d) => filled(width - 1 - d, u, v),
      showHidden,
    ),
  };
}
