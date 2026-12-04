import { z } from '../../content/schema/zod-browser';
import { SketchGrid } from '../../diagrams/drawing/sketch-grid';

import type { Response } from '../../engine/marking';
import type { Theme } from '../theme';

const point = z.object({
  column: z.int().nonnegative(),
  row: z.int().nonnegative(),
});
const lines = z.array(
  z.object({
    from: point,
    to: point,
    line: z.enum(['visible', 'hidden', 'centre']),
  }),
);
const drawing = z.object({ segments: lines });
const grid = z.object({
  columns: z.int().min(1).max(30).default(6),
  rows: z.int().min(1).max(30).default(5),
});

export function SketchAnswer({
  raw,
  onChange,
  component,
  props,
  theme,
}: {
  raw: Response['raw'];
  onChange: (raw: Response['raw']) => void;
  component?: string | undefined;
  props?: Record<string, unknown> | undefined;
  theme: Theme;
}) {
  const size = grid.safeParse(props ?? {});
  const velocity = component === 'VelocitySketch';
  const forces = component === 'ForceSketch';
  return (
    <SketchGrid
      {...size.data}
      {...(velocity && {
        title: 'Velocity–time grid',
        lineTypes: ['visible'],
        removeSegments: true,
        axes: { horizontal: 'Time (s)', vertical: 'Velocity (m/s)' },
      })}
      {...(forces && {
        title: 'Free-body sketch grid',
        lineTypes: ['visible'],
        removeSegments: true,
        forceOrigin: { column: 3, row: 3 },
      })}
      isometric={component === 'IsoGrid'}
      mode={theme}
      segments={drawing.safeParse(raw).data?.segments ?? []}
      onChange={(segments) => {
        onChange({
          segments: segments.map(({ from, to, line }) => ({
            from: { ...from },
            to: { ...to },
            line,
          })),
        });
      }}
    />
  );
}
