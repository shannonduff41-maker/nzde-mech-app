import { useDiagram } from '../../diagrams/diagram-context';
import { placeLabels } from '../../diagrams/geometry';
import { AngleArc } from '../../diagrams/primitives/angle-arc';
import { Axes } from '../../diagrams/primitives/axes';
import { Beam } from '../../diagrams/primitives/beam';
import { Body } from '../../diagrams/primitives/body';
import { Dimension } from '../../diagrams/primitives/dimension';
import { FigureTag } from '../../diagrams/primitives/figure-tag';
import { ForceArrow, forceLabel } from '../../diagrams/primitives/force-arrow';
import { Hatch } from '../../diagrams/primitives/hatch';
import { Label } from '../../diagrams/primitives/label';
import { MomentArrow } from '../../diagrams/primitives/moment-arrow';
import { Support } from '../../diagrams/primitives/support';

import type { ReactNode } from 'react';

const origin = { x: 0, y: 0 };

function ClusteredForces() {
  const { map, frame, theme } = useDiagram();
  const arrows = [
    { from: { x: -2, y: -0.7 }, to: { x: 2, y: 0.5 }, label: { text: '3 kN' } },
    {
      from: { x: -2, y: 0.2 },
      to: { x: 1, y: 0.7 },
      label: { text: '2 kN' },
      dashed: true,
    },
  ];
  const segments = arrows.map(({ from, to, label }) => ({
    start: map(from),
    end: map(to),
    label,
  }));
  const clearance = theme.stroke.heavy * 1.5;
  const obstacles = segments.map(({ start, end }) => ({
    x: Math.min(start.x, end.x) - clearance,
    y: Math.min(start.y, end.y) - clearance,
    width: Math.abs(end.x - start.x) + 2 * clearance,
    height: Math.abs(end.y - start.y) + 2 * clearance,
  }));
  const positions = placeLabels(
    segments.map(({ start, end, label }, index) =>
      forceLabel(start, end, label, theme.font.size, index === 0 ? -1 : 1),
    ),
    frame,
    obstacles,
  );
  return arrows.map((arrow, index) => (
    <ForceArrow
      key={arrow.label.text}
      {...arrow}
      labelAt={positions[index] ?? map(arrow.to)}
    />
  ));
}

function AngleFixture({ reverse }: { reverse?: boolean }) {
  const { map, theme } = useDiagram();
  const degrees = reverse ? -60 : 45;
  const length = 2.2;
  const radians = (degrees * Math.PI) / 180;
  const centre = map(origin);
  const horizontal = map({ x: length, y: 0 });
  const ray = map({
    x: length * Math.cos(radians),
    y: length * Math.sin(radians),
  });
  const label = { text: reverse ? '60°' : '45°' };
  return (
    <g>
      <path
        d={`M ${String(horizontal.x)} ${String(horizontal.y)} L ${String(centre.x)} ${String(centre.y)} L ${String(ray.x)} ${String(ray.y)}`}
        fill={theme.noPaint}
        stroke={theme.axis}
        strokeWidth={theme.stroke.thin}
      />
      <AngleArc
        centre={origin}
        radius={1}
        start={0}
        sweep={degrees}
        label={label}
      />
    </g>
  );
}

function LabelFixture({ formula }: { formula?: boolean }) {
  const { map } = useDiagram();
  return (
    <Label
      at={map(origin)}
      label={
        formula
          ? { text: 'σ = F/A', tex: String.raw`\sigma = \frac{F}{A}` }
          : { text: 'θ' }
      }
    />
  );
}

interface Fixture {
  title: string;
  description: string;
  drawing: ReactNode;
}

export const diagramFixtures = {
  ForceArrow: [
    {
      title: 'Vertical load',
      description:
        'A solid force arrow begins at its point of application and points vertically down. The load is 5 kN.',
      drawing: (
        <ForceArrow
          from={{ x: 0, y: 1.8 }}
          to={{ x: 0, y: -1.8 }}
          label={{ text: '5 kN' }}
        />
      ),
    },
    {
      title: 'Neighbouring force labels',
      description:
        'Two arrows point up and to the right. The lower solid shaft is labelled 3 kN. The upper dashed shaft is labelled 2 kN. The labels sit clear of both arrows.',
      drawing: <ClusteredForces />,
    },
  ],
  MomentArrow: [
    {
      title: 'Anticlockwise moment',
      description:
        'A circular arrow labelled M points anticlockwise around the centre.',
      drawing: (
        <MomentArrow centre={origin} radius={1.25} start={-65} sweep={225} />
      ),
    },
    {
      title: 'Clockwise moment',
      description:
        'A circular arrow labelled M points clockwise around the centre.',
      drawing: (
        <MomentArrow centre={origin} radius={1.25} start={245} sweep={-225} />
      ),
    },
  ],
  Body: [
    {
      title: 'Filled block',
      description: 'A horizontal rectangular block with a solid outline.',
      drawing: <Body bounds={{ x: -2.6, y: -0.9, width: 5.2, height: 1.8 }} />,
    },
    {
      title: 'Upright block',
      description: 'An upright rectangular block with a solid dark outline.',
      drawing: (
        <Body bounds={{ x: -0.85, y: -1.65, width: 1.7, height: 3.3 }} />
      ),
    },
  ],
  Beam: [
    {
      title: 'Horizontal beam',
      description:
        'A slender filled horizontal beam with depth equal to one twelfth of its span.',
      drawing: <Beam from={{ x: -4, y: 0 }} to={{ x: 4, y: 0 }} />,
    },
    {
      title: 'Inclined beam',
      description: 'A slender outline beam rises from left to right.',
      drawing: (
        <Beam from={{ x: -3, y: -1.5 }} to={{ x: 3, y: 1.5 }} outlineOnly />
      ),
    },
  ],
  Support: [
    {
      title: 'Pin and roller',
      description:
        'A pin joint above a triangular base sits on hatched ground at left. A flat plate on two rollers sits on hatched ground at right.',
      drawing: (
        <>
          <Support at={{ x: -2, y: 0 }} kind="pin" />
          <Support at={{ x: 2, y: 0 }} kind="roller" />
        </>
      ),
    },
    {
      title: 'Fixed edge and smooth surface',
      description:
        'A vertical fixed edge with hatching behind it sits at left. A short curved smooth surface sits at right.',
      drawing: (
        <>
          <Support at={{ x: -2, y: 0 }} kind="fixed" rotation={-90} />
          <Support at={{ x: 2, y: 0 }} kind="smooth" />
        </>
      ),
    },
  ],
  Hatch: [
    {
      title: 'Section hatching',
      description:
        'Fine, evenly spaced 45° lines are clipped to a horizontal rectangular strip.',
      drawing: <Hatch bounds={{ x: -3, y: -0.4, width: 6, height: 0.8 }} />,
    },
    {
      title: 'Upright hatched strip',
      description:
        'Evenly spaced 45° lines are clipped to a narrow upright strip.',
      drawing: (
        <Hatch
          bounds={{ x: -0.5, y: -1.7, width: 1, height: 3.4 }}
          spacing={7}
        />
      ),
    },
  ],
  Dimension: [
    {
      title: 'Horizontal dimension',
      description:
        'Two witness lines above a block mark a width of 4 m. The filled arrowheads sit between the witness lines.',
      drawing: (
        <>
          <Body bounds={{ x: -2, y: -1.15, width: 4, height: 1 }} />
          <Dimension
            from={{ x: -2, y: -0.15 }}
            to={{ x: 2, y: -0.15 }}
            offset={0.85}
            label={{ text: '4 m' }}
          />
        </>
      ),
    },
    {
      title: 'Short vertical dimension',
      description:
        'Two witness lines to the right of a thin section mark a height of 0.2 m. The arrowheads sit outside the witness lines and face towards them.',
      drawing: (
        <>
          <Body bounds={{ x: -2, y: -0.1, width: 4, height: 0.2 }} />
          <Dimension
            from={{ x: 2, y: -0.1 }}
            to={{ x: 2, y: 0.1 }}
            offset={-1}
            label={{ text: '0.2 m' }}
          />
        </>
      ),
    },
  ],
  Axes: [
    {
      title: 'Cartesian axes with origin',
      description:
        'Dashed x and y axes meet at an origin marked O. Positive x points right and positive y points up.',
      drawing: (
        <Axes
          origin={{ x: -1.5, y: -1.5 }}
          xLength={3}
          yLength={3}
          originLabel
        />
      ),
    },
    {
      title: 'Wide Cartesian axes',
      description:
        'A long dashed x axis points right and a shorter dashed y axis points up.',
      drawing: <Axes origin={{ x: -3, y: -0.95 }} xLength={6} yLength={1.9} />,
    },
  ],
  AngleArc: [
    {
      title: 'Angle above the horizontal',
      description:
        'A thin circular arc marks 45° anticlockwise from the horizontal ray.',
      drawing: <AngleFixture />,
    },
    {
      title: 'Angle below the horizontal',
      description:
        'A thin circular arc marks 60° clockwise from the horizontal ray.',
      drawing: <AngleFixture reverse />,
    },
  ],
  Label: [
    {
      title: 'Simple variable',
      description: 'The variable theta is set in italic serif type.',
      drawing: <LabelFixture />,
    },
    {
      title: 'Typeset fraction',
      description: 'Sigma equals force divided by area.',
      drawing: <LabelFixture formula />,
    },
  ],
  FigureTag: [
    {
      title: 'Figure tag 4/6',
      description: 'A rectangular tag with rounded corners reads FIGURE 4/6.',
      drawing: <FigureTag at={{ x: -2, y: -0.6 }} number="4/6" />,
    },
    {
      title: 'Figure tag 7/3',
      description: 'A rectangular tag with rounded corners reads FIGURE 7/3.',
      drawing: <FigureTag at={{ x: -2, y: -0.6 }} number="7/3" />,
    },
  ],
} satisfies Record<string, readonly [Fixture, Fixture]>;
