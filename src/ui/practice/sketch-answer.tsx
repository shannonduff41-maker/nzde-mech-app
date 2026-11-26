import { z } from '../../content/schema/zod-browser';
import { SketchGrid } from '../../diagrams/drawing/sketch-grid';

import type { Response } from '../../engine/marking';
import type { Theme } from '../theme';

const point = z.object({
  column: z.int().nonnegative(),
  row: z.int().nonnegative(),
});
const drawing = z.object({
  segments: z.array(
    z.object({
      from: point,
      to: point,
      line: z.enum(['visible', 'hidden', 'centre']),
    }),
  ),
});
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
  const dimensions = grid.safeParse(props ?? {});
  return (
    <SketchGrid
      {...dimensions.data}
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
