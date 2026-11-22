import { useDiagram } from '../diagram-context';
import { coordinates, placeLabels } from '../geometry';
import { ForceArrow, forceLabel } from '../primitives/force-arrow';
import { Label } from '../primitives/label';

import type { Point } from '../geometry';

/** Format a diagram value to three significant figures, using a true minus sign. */
export function valueText(value: number) {
  return new Intl.NumberFormat('en-NZ', {
    maximumSignificantDigits: 3,
    useGrouping: false,
  })
    .format(value === 0 ? 0 : value)
    .replace('-', '−')
    .replace(/\d{5,}(?=\.|$)/u, (digits) =>
      digits.replace(/\B(?=(?:\d{3})+$)/gu, ' '),
    );
}

export function WorldLabel({
  at,
  text,
  dx = 0,
  dy = 0,
  italic,
}: {
  at: Point;
  text: string;
  dx?: number;
  dy?: number;
  italic?: boolean;
}) {
  const { map } = useDiagram();
  const point = map(at);
  return (
    <Label
      at={{ x: point.x + dx, y: point.y + dy }}
      label={{ text, ...(italic === undefined ? {} : { italic }) }}
    />
  );
}

export function Line({
  from,
  to,
  dashed = false,
  grid = false,
}: {
  from: Point;
  to: Point;
  dashed?: boolean;
  grid?: boolean;
}) {
  const { map, theme } = useDiagram();
  const a = map(from);
  const b = map(to);
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={grid ? theme.grid : theme.axis}
      strokeWidth={theme.stroke.thin}
      strokeDasharray={dashed ? theme.dash.hidden : undefined}
    />
  );
}

export function Dot({ at, open = false }: { at: Point; open?: boolean }) {
  const { map, theme } = useDiagram();
  const { x, y } = map(at);
  return (
    <circle
      cx={x}
      cy={y}
      r={3.5}
      fill={open ? theme.paper : theme.ink}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}

export function Trace({
  points,
  dashed = false,
  fill = false,
}: {
  points: readonly Point[];
  dashed?: boolean;
  fill?: boolean;
}) {
  const { map, theme } = useDiagram();
  return (
    <polyline
      points={points.map((p) => coordinates(map(p))).join(' ')}
      fill={fill ? theme.bodyFill : theme.noPaint}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
      strokeDasharray={dashed ? theme.dash.hidden : undefined}
    />
  );
}

type Arrow = {
  from: Point;
  to: Point;
  text: string;
  dashed?: boolean;
  side?: 1 | -1;
};

const vectorLabel = (text: string) => ({
  text,
  italic: /^\p{L}[₀-₉]*$/u.test(text),
});

export function ForceSet({
  arrows,
  monochrome = false,
}: {
  arrows: readonly Arrow[];
  monochrome?: boolean;
}) {
  const { map, frame, theme } = useDiagram();
  const active = arrows.filter(
    ({ from, to }) => from.x !== to.x || from.y !== to.y,
  );
  const anchors = placeLabels(
    active.map(({ from, to, text, side }) =>
      forceLabel(map(from), map(to), vectorLabel(text), theme.font.size, side),
    ),
    frame,
  );
  return active.map(({ from, to, text, dashed }, index) => (
    <ForceArrow
      monochrome={monochrome}
      key={index}
      from={from}
      to={to}
      label={vectorLabel(text)}
      {...(dashed === undefined ? {} : { dashed })}
      labelAt={anchors[index] ?? map(to)}
    />
  ));
}
