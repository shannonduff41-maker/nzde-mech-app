import { z } from '../../content/schema/zod-browser';
import { IsoAnswerOptions } from '../../diagrams/drawing/iso-answer-options';
import { OrthoSketchAnswer } from '../../diagrams/drawing/ortho-sketch-answer';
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
const views = z.object({ front: lines, top: lines, right: lines });
const dimensions = z.object({
  width: z.int().min(1).max(5),
  depth: z.int().min(1).max(4),
  height: z.int().min(1).max(4),
  showHidden: z.boolean(),
});
const choices = z.object({
  options: z
    .array(
      z.object({
        id: z.string(),
        voxels: z.array(z.object({ x: z.int(), y: z.int(), z: z.int() })),
        extraDash: z.boolean(),
      }),
    )
    .length(4),
});
const choice = z.object({ option: z.string() });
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
  if (component === 'OrthoSketch') {
    const sizes = dimensions.safeParse(props).data;
    if (!sizes) return <p>The drawing grid is unavailable.</p>;
    const response = views.safeParse(raw).data ?? {
      front: [],
      top: [],
      right: [],
    };
    return (
      <OrthoSketchAnswer
        {...sizes}
        mode={theme}
        response={response}
        onEdit={(view, segments) => {
          onChange({
            ...response,
            [view]: segments.map(({ from, to, line }) => ({
              from: { ...from },
              to: { ...to },
              line,
            })),
          });
        }}
      />
    );
  }
  if (component === 'IsoOptions') {
    const options = choices.safeParse(props).data?.options;
    if (!options) return <p>The drawing choices are unavailable.</p>;
    return (
      <IsoAnswerOptions
        options={options}
        mode={theme}
        selected={choice.safeParse(raw).data?.option}
        onSelect={(option) => {
          onChange({ option });
        }}
      />
    );
  }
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
