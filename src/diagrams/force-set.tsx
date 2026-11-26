import { useDiagram } from './diagram-context';
import { placeLabels } from './geometry';
import { ForceArrow, forceLabel } from './primitives/force-arrow';

import type { Point } from './geometry';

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
