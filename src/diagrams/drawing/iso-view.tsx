import { Diagram } from '../diagram';
import { isometricEdges, isometricPoint } from './voxel-projection';
import { DimensionLine } from '../primitives/dimension-line';
import { WorldPath } from '../primitives/world-path';

import type { Bounds } from '../geometry';
import type { DiagramMode } from '../theme';
import type { Voxel } from './voxel-projection';

/** Show visible edges of a voxel solid using equal isometric axes at 30° to horizontal. */
export function IsoView({
  voxels,
  mode,
  title = 'Isometric view',
  extraDash = false,
  showHeights = false,
  heightTableOpen = false,
  millimetresPerUnit,
  compact = false,
  world,
}: {
  voxels: readonly Voxel[];
  mode: DiagramMode;
  title?: string;
  extraDash?: boolean;
  showHeights?: boolean;
  heightTableOpen?: boolean;
  millimetresPerUnit?: number | undefined;
  compact?: boolean;
  world?: Bounds;
}) {
  const edges = isometricEdges(voxels);
  const points = edges.flatMap(({ from, to }) => [from, to]);
  const xs = points.length ? points.map(({ x }) => x) : [0];
  const ys = points.length ? points.map(({ y }) => y) : [0];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...voxels.map((voxel) => voxel.x + 1));
  const depth = Math.max(...voxels.map((voxel) => voxel.y + 1));
  const height = Math.max(...voxels.map((voxel) => voxel.z + 1));
  const dimensioned = millimetresPerUnit !== undefined && voxels.length > 0;
  const columns = (count: number) =>
    Array.from({ length: count }, (_, index) => index);
  const description = voxels.length
    ? `Equal-scale view from front, right and above. Occupied cubes at (right, back, up) coordinates ${voxels.map((voxel) => `(${String(voxel.x)}, ${String(voxel.y)}, ${String(voxel.z)})`).join(', ')}.`
    : 'Empty model.';
  const dimensions = dimensioned
    ? ` Overall width ${String(width * millimetresPerUnit)} mm, depth ${String(depth * millimetresPerUnit)} mm and height ${String(height * millimetresPerUnit)} mm.`
    : '';
  return (
    <>
      <Diagram
        title={title}
        description={
          extraDash
            ? `${description}${dimensions} A short dashed line crosses the lower front face.`
            : description + dimensions
        }
        mode={mode}
        width={compact ? 320 : 600}
        height={compact ? 235 : 260}
        padding={dimensioned ? 47 : compact ? 12 : 24}
        world={
          world ?? {
            x,
            y,
            width: Math.max(...xs) - x,
            height: Math.max(...ys) - y,
          }
        }
      >
        {edges.map(({ from, to }, index) => (
          <WorldPath key={index} points={[from, to]} />
        ))}
        {dimensioned &&
          [
            {
              from: { x: 0, y: 0, z: 0 },
              to: { x: width, y: 0, z: 0 },
              offset: -0.48,
              value: width,
            },
            {
              from: { x: width, y: 0, z: 0 },
              to: { x: width, y: depth, z: 0 },
              offset: -0.48,
              value: depth,
            },
            {
              from: { x: width, y: depth, z: 0 },
              to: { x: width, y: depth, z: height },
              offset: -0.65,
              value: height,
            },
          ].map(({ from, to, offset, value }) => (
            <DimensionLine
              key={`${String(to.x)}/${String(to.y)}/${String(to.z)}`}
              from={isometricPoint(from)}
              to={isometricPoint(to)}
              offset={offset}
              label={{ text: String(value * millimetresPerUnit) }}
            />
          ))}
        {extraDash && (
          <WorldPath
            points={[0.3, 1.8].map((x) => isometricPoint({ x, y: 0, z: 0.45 }))}
            dash="hidden"
            weight="thin"
          />
        )}
      </Diagram>
      {showHeights && (
        <>
          <p>
            The front is the left-facing side in the picture. The right is the
            right-facing side. Each column of cubes starts at the base.
          </p>
          <details open={heightTableOpen ? true : undefined}>
            <summary>Read cube heights from front to back</summary>
            <table>
              <caption>
                Cube heights. Read columns left to right from the front.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Depth</th>
                  {columns(width).map((x) => (
                    <th scope="col" key={x}>
                      {x + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {columns(depth).map((y) => (
                  <tr key={y}>
                    <th scope="row">
                      {y === 0 ? 'Front' : y === depth - 1 ? 'Back' : y + 1}
                    </th>
                    {columns(width).map((x) => (
                      <td key={x}>
                        {Math.max(
                          0,
                          ...voxels
                            .filter((cell) => cell.x === x && cell.y === y)
                            .map(({ z }) => z + 1),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  );
}
