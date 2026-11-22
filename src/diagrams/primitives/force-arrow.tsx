import { useDiagram } from '../diagram-context';
import { advance, direction, placeLabels } from '../geometry';
import { Arrowhead, arrowheadLength } from './arrowhead';
import { Label, labelSize } from './label';

import type { Bounds, Point } from '../geometry';
import type { LabelContent } from './label';

interface ForceArrowProps {
  from: Point;
  to: Point;
  label?: LabelContent;
  dashed?: boolean;
  monochrome?: boolean;
  avoid?: readonly Bounds[];
  labelAt?: Point;
}

/** Find the preferred force-label box beside a shaft, in viewBox units. Use −1 for the opposite side. */
export function forceLabel(
  from: Point,
  to: Point,
  label: LabelContent,
  fontSize: number,
  side: 1 | -1 = 1,
) {
  const size = labelSize(label, fontSize);
  const vector = direction(from, to);
  if (!vector) return { ...size, at: from };
  const normal =
    vector.x >= 0
      ? { x: vector.y, y: -vector.x }
      : { x: -vector.y, y: vector.x };
  const offset =
    (Math.abs(normal.x) * size.width + Math.abs(normal.y) * size.height) / 2 +
    6;
  return {
    ...size,
    at: advance(
      advance(from, vector, vector.length * 0.65),
      normal,
      offset * side,
    ),
  };
}

/** Draw a force from its point of application to its tip, with a label placed beside the shaft. */
export function ForceArrow({
  from,
  to,
  label,
  dashed = false,
  monochrome = false,
  avoid,
  labelAt,
}: ForceArrowProps) {
  const { map, frame, theme } = useDiagram();
  const paint = monochrome ? theme.ink : theme.force;
  const start = map(from);
  const tip = map(to);
  const vector = direction(start, tip);
  if (!vector) return null;
  const length = arrowheadLength(theme.stroke.heavy, vector.length * 0.7);
  const base = advance(tip, vector, -length);
  const [at] =
    label && !labelAt
      ? placeLabels(
          [forceLabel(start, tip, label, theme.font.size)],
          frame,
          avoid,
        )
      : [labelAt];

  return (
    <g>
      <line
        x1={start.x}
        y1={start.y}
        x2={base.x}
        y2={base.y}
        stroke={paint}
        strokeWidth={theme.stroke.heavy}
        strokeDasharray={dashed ? theme.dash.axis : undefined}
      />
      <Arrowhead tip={tip} direction={vector} length={length} fill={paint} />
      {label && <Label at={at ?? start} label={label} />}
    </g>
  );
}
