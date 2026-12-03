import { Diagram } from '../diagram';
import { WorldLabel } from '../drawing';
import { orthographicEdges } from './voxel-projection';
import { DimensionLine } from '../primitives/dimension-line';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type {
  OrthographicView,
  ProjectedEdge,
  Voxel,
} from './voxel-projection';

const names: Record<OrthographicView, string> = {
  front: 'Front',
  top: 'Top',
  right: 'Right',
};
const views: readonly OrthographicView[] = ['top', 'front', 'right'];

// Merge adjoining unit segments so the dash phase carries through the length of a feature.
function strokes(edges: readonly ProjectedEdge[]) {
  const rows = new Map<string, ProjectedEdge[]>();
  for (const edge of edges) {
    const horizontal = edge.from.y === edge.to.y;
    const key = horizontal
      ? `row ${String(edge.from.y)}`
      : `column ${String(edge.from.x)}`;
    const row = rows.get(key) ?? [];
    row.push(edge);
    rows.set(key, row);
  }
  const result: ProjectedEdge[] = [];
  for (const row of rows.values()) {
    row.sort((a, b) => a.from.x - b.from.x || a.from.y - b.from.y);
    let last: ProjectedEdge | undefined;
    for (const edge of row) {
      if (
        last &&
        last.hidden === edge.hidden &&
        last.to.x === edge.from.x &&
        last.to.y === edge.from.y
      ) {
        last.to = edge.to;
      } else {
        last = { ...edge };
        result.push(last);
      }
    }
  }
  return result.sort((a, b) => Number(b.hidden) - Number(a.hidden));
}

/** Draw a voxel solid in aligned third-angle views, with continuous visible and dashed hidden lines. */
export function OrthoViews({
  voxels,
  mode,
  showHidden = true,
  compact = false,
  millimetresPerUnit,
}: {
  voxels: readonly Voxel[];
  mode: DiagramMode;
  showHidden?: boolean;
  compact?: boolean;
  millimetresPerUnit?: number | undefined;
}) {
  const x = Math.min(...voxels.map((voxel) => voxel.x), Infinity);
  const y = Math.min(...voxels.map((voxel) => voxel.y), Infinity);
  const z = Math.min(...voxels.map((voxel) => voxel.z), Infinity);
  const model = voxels.map((voxel) => ({
    x: voxel.x - x,
    y: voxel.y - y,
    z: voxel.z - z,
  }));
  const width = Math.max(1, ...model.map((voxel) => voxel.x + 1));
  const depth = Math.max(1, ...model.map((voxel) => voxel.y + 1));
  const height = Math.max(1, ...model.map((voxel) => voxel.z + 1));
  const gap = Math.max(2, (width + depth) / 4);
  const offsets = {
    front: { x: 0, y: 0 },
    top: { x: 0, y: height + gap },
    right: { x: width + gap, y: 0 },
  };
  const projections = views.map((view) => ({
    view,
    edges: orthographicEdges(model, view).filter(
      ({ hidden }) => showHidden || !hidden,
    ),
  }));
  const dimensioned = millimetresPerUnit !== undefined && model.length > 0;
  const dimensions = dimensioned
    ? ` Overall width ${String(width * millimetresPerUnit)} mm, depth ${String(depth * millimetresPerUnit)} mm and height ${String(height * millimetresPerUnit)} mm.`
    : '';
  const description = model.length
    ? `Top above front and right alongside front. ${String(width)} units wide, ${String(depth)} deep and ${String(height)} high. ${projections
        .map(({ view, edges }) => {
          if (!compact) {
            const hidden = edges.filter((edge) => edge.hidden);
            return `${names[view]} view has ${String(edges.length - hidden.length)} visible unit edges${hidden.length ? ` and dashed hidden edges from ${hidden.map(({ from, to }) => `(${String(from.x)}, ${String(from.y)}) to (${String(to.x)}, ${String(to.y)})`).join(', ')}` : ''}.`;
          }
          return `${names[view]} view. ${strokes(edges)
            .map(
              ({ from, to, hidden }) =>
                `${hidden ? 'Dashed' : 'Visible'} (${String(from.x)}, ${String(from.y)}) to (${String(to.x)}, ${String(to.y)})`,
            )
            .join('. ')}.`;
        })
        .join(' ')}`
    : 'Empty model. Top above front and right alongside front.';
  return (
    <Diagram
      title="Third-angle orthographic views"
      description={description + dimensions}
      mode={mode}
      width={compact ? 400 : 600}
      height={compact ? 300 : 360}
      padding={dimensioned ? 53 : 30}
      world={{
        x: 0,
        y: 0,
        width: width + gap + depth,
        height: height + gap + depth,
      }}
    >
      {dimensioned &&
        [
          {
            from: { x: 0, y: 0 },
            to: { x: width, y: 0 },
            offset: -0.5,
            value: width,
          },
          {
            from: { x: width, y: 0 },
            to: { x: width, y: height },
            offset: -0.5,
            value: height,
          },
          {
            from: { x: width, y: offsets.top.y },
            to: { x: width, y: offsets.top.y + depth },
            offset: -0.5,
            value: depth,
          },
        ].map(({ from, to, offset, value }) => (
          <DimensionLine
            key={`${String(to.x)}/${String(to.y)}`}
            from={from}
            to={to}
            offset={offset}
            label={{ text: String(value * millimetresPerUnit) }}
          />
        ))}
      {projections.map(({ view, edges }) => {
        const offset = offsets[view];
        return (
          <g key={view}>
            {strokes(edges).map(({ from, to, hidden }, index) => (
              <WorldPath
                key={index}
                weight={hidden ? 'thin' : 'medium'}
                {...(hidden ? { dash: 'hidden' } : {})}
                points={[from, to].map((point) => ({
                  x: point.x + offset.x,
                  y: point.y + offset.y,
                }))}
              />
            ))}
            <WorldLabel
              at={{
                x: offset.x + (view === 'right' ? depth : width) / 2,
                y: offset.y,
              }}
              text={names[view]}
              dy={dimensioned && view === 'front' ? 38 : 17}
            />
          </g>
        );
      })}
    </Diagram>
  );
}
