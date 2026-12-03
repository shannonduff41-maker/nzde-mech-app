import { areaCentroid } from '../../engine/mechanics';
import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { coordinates } from '../geometry';
import { Axes } from '../primitives/axes';
import { DimensionLine } from '../primitives/dimension-line';

import type { AreaPart } from '../../engine/mechanics';
import type { DiagramMode } from '../theme';

function corners(part: AreaPart) {
  switch (part.kind) {
    case 'rectangle':
      return [
        { x: part.x, y: part.y },
        { x: part.x + part.width, y: part.y + part.height },
      ];
    case 'circle':
      return [
        { x: part.x - part.radius, y: part.y - part.radius },
        { x: part.x + part.radius, y: part.y + part.radius },
      ];
    case 'triangle':
      return part.vertices;
  }
}

function AreaShape({ part }: { part: AreaPart }) {
  const { map, scale, theme } = useDiagram();
  const paint = {
    fill: part.hole ? theme.paper : theme.bodyFill,
    stroke: theme.ink,
    strokeWidth: theme.stroke.medium,
    strokeDasharray: part.hole ? theme.dash.hidden : undefined,
  };
  switch (part.kind) {
    case 'rectangle': {
      const a = map({ x: part.x, y: part.y + part.height });
      return (
        <rect
          x={a.x}
          y={a.y}
          width={part.width * scale}
          height={part.height * scale}
          {...paint}
        />
      );
    }
    case 'circle': {
      const a = map(part);
      return <circle cx={a.x} cy={a.y} r={part.radius * scale} {...paint} />;
    }
    case 'triangle':
      return (
        <polygon
          points={part.vertices.map((p) => coordinates(map(p))).join(' ')}
          {...paint}
        />
      );
  }
}

/** Draw a composite plate in millimetres. Solids may share edges, and each hole lies within the plate. */
export function CompositeArea({
  parts,
  showCentroid = true,
  showDimensions = false,
  mode = 'light',
}: {
  parts: readonly AreaPart[];
  showCentroid?: boolean;
  showDimensions?: boolean;
  mode?: DiagramMode;
}) {
  const centroid = areaCentroid(parts);
  const points = [{ x: 0, y: 0 }, ...parts.flatMap(corners)];
  const left = Math.min(...points.map(({ x }) => x));
  const right = Math.max(...points.map(({ x }) => x));
  const bottom = Math.min(...points.map(({ y }) => y));
  const top = Math.max(...points.map(({ y }) => y));
  const margin =
    Math.max(right - left, top - bottom, 1) * (showDimensions ? 0.24 : 0.16);
  const details = parts.map((part) => {
    const role = part.hole ? 'cut-out' : 'solid';
    const position = (x: number, y: number) =>
      `(${valueText(x)}, ${valueText(y)}) mm`;
    switch (part.kind) {
      case 'rectangle':
        return `Rectangular ${role} ${valueText(part.width)} mm wide, ${valueText(part.height)} mm high, lower left at ${position(part.x, part.y)}.`;
      case 'circle':
        return `Circular ${role} of radius ${valueText(part.radius)} mm centred at ${position(part.x, part.y)}.`;
      case 'triangle':
        return `Triangular ${role} with vertices at ${part.vertices.map(({ x, y }) => position(x, y)).join(', ')}.`;
    }
  });
  const { x, y, area } = centroid;
  return (
    <Diagram
      title={showCentroid ? 'Composite area and centroid' : 'Composite area'}
      description={`Positive x points right and positive y up from O. ${details.join(' ')}${!showCentroid ? '' : area > 0 ? ` The net area is ${valueText(area)} mm² and centroid C is at x = ${valueText(x)} mm, y = ${valueText(y)} mm.` : ' The net area is zero and there is no centroid.'}`}
      world={{
        x: left - margin,
        y: bottom - margin,
        width: right - left + 2 * margin,
        height: top - bottom + 2 * margin,
      }}
      height={410}
      padding={16}
      mode={mode}
    >
      {[
        ...parts.filter(({ hole }) => !hole),
        ...parts.filter(({ hole }) => hole),
      ].map((part, index) => (
        <AreaShape key={index} part={part} />
      ))}
      <Axes
        origin={{ x: 0, y: 0 }}
        xLength={right + margin * 0.6}
        yLength={top + margin * 0.6}
        originLabel
      />
      {showDimensions && (
        <>
          <DimensionLine
            from={{ x: left, y: top }}
            to={{ x: right, y: top }}
            offset={margin * 0.42}
            label={{ text: `${valueText(right - left)} mm` }}
          />
          <DimensionLine
            from={{ x: right, y: bottom }}
            to={{ x: right, y: top }}
            offset={-margin * 0.4}
            label={{ text: `${valueText(top - bottom)} mm` }}
          />
        </>
      )}
      {showCentroid && area > 0 && (
        <>
          <Line from={{ x, y: 0 }} to={centroid} dashed />
          <Line from={{ x: 0, y }} to={centroid} dashed />
          <Dot at={centroid} open />
          <WorldLabel at={centroid} text="C" dx={11} dy={-10} italic={false} />
        </>
      )}
    </Diagram>
  );
}
