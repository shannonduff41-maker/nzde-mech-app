import { Diagram } from '../diagram';
import { isometricEdges } from './voxel-projection';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { Voxel } from './voxel-projection';

/** Show visible edges of a voxel solid using equal isometric axes at 30° to horizontal. */
export function IsoView({
  voxels,
  mode,
  title = 'Isometric view',
}: {
  voxels: readonly Voxel[];
  mode: DiagramMode;
  title?: string;
}) {
  const edges = isometricEdges(voxels);
  const points = edges.flatMap(({ from, to }) => [from, to]);
  const xs = points.length ? points.map(({ x }) => x) : [0];
  const ys = points.length ? points.map(({ y }) => y) : [0];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const description = voxels.length
    ? `Equal-scale view from front, right and above. Occupied cubes at (right, back, up) coordinates ${voxels.map((voxel) => `(${String(voxel.x)}, ${String(voxel.y)}, ${String(voxel.z)})`).join(', ')}.`
    : 'Empty model.';
  return (
    <Diagram
      title={title}
      description={description}
      mode={mode}
      height={260}
      world={{ x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }}
    >
      {edges.map(({ from, to }, index) => (
        <WorldPath key={index} points={[from, to]} />
      ))}
    </Diagram>
  );
}
