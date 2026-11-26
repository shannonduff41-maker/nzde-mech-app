import { useDiagram } from './diagram-context';
import { coordinates } from './geometry';
import { SvgLabel } from './primitives/svg-label';

import type { Point } from './geometry';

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
    <SvgLabel
      at={{ x: point.x + dx, y: point.y + dy }}
      text={text}
      {...(italic === undefined ? {} : { italic })}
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
