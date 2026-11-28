import { DimensionLine } from './dimension-line';
import { Label } from './label';

import type { Point } from '../geometry';
import type { LabelContent } from './label';

/** Mark a length with witness lines and an optional maths label. */
export function Dimension(props: {
  from: Point;
  to: Point;
  offset: number;
  label: LabelContent;
}) {
  return (
    <DimensionLine
      {...props}
      renderLabel={(at, label) => <Label at={at} label={label} />}
    />
  );
}
