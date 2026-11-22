import { useId } from 'react';

import { useDiagram } from '../diagram-context';
import { Line, WorldLabel, valueText } from '../drawing';
import { coordinates } from '../geometry';
import { Dimension } from '../primitives/dimension';
import { HatchPattern } from '../primitives/hatch-pattern';
import { WorldPath } from '../primitives/world-path';

import type { Point } from '../geometry';

interface ManometerDrawingProps {
  points: readonly [Point, Point, Point, Point];
  interfaceLeft: number;
  leftSurface: number;
  rightSurface: Point;
  bore: number;
  rightBore: number;
  bulb: boolean;
  angle: number;
  open: boolean;
}

/** Join the inside and outside tube walls and clip the liquid hatches to horizontal surfaces. */
export function ManometerDrawing({
  points,
  interfaceLeft,
  leftSurface,
  rightSurface,
  bore,
  rightBore,
  bulb,
  angle,
  open,
}: ManometerDrawingProps) {
  const { map, theme, frame } = useDiagram();
  const id = useId();
  const [leftTop, leftBend, rightBend, rightTop] = points;
  const theta = (angle * Math.PI) / 180;
  const innerWall = (side: number) => [
    { x: leftTop.x + (side * bore) / 2, y: leftTop.y },
    { x: leftBend.x + (side * bore) / 2, y: leftBend.y + (side * bore) / 2 },
    {
      x: rightBend.x - ((side * rightBore) / 2) * Math.tan(theta / 2),
      y: rightBend.y + (side * rightBore) / 2,
    },
    {
      x: rightTop.x - ((side * rightBore) / 2) * Math.sin(theta),
      y: rightTop.y + ((side * rightBore) / 2) * Math.cos(theta),
    },
  ];
  const inside = innerWall(1);
  const outside = innerWall(-1);
  const tube = [...inside, ...outside.slice().reverse()]
    .map((point) => coordinates(map(point)))
    .join(' ');
  const left = map({ x: 0, y: interfaceLeft });
  const upper = map({ x: 0, y: leftSurface });
  const right = map(rightSurface);
  const split = map({ x: rightBend.x / 2, y: 0 }).x;
  const difference = rightSurface.y - interfaceLeft;
  const horizontalHalfBore = rightBore / (2 * Math.sin(theta));
  const dimensionX =
    Math.min(
      rightTop.x,
      rightSurface.x + Math.max(0, -difference) / Math.tan(theta),
    ) + horizontalHalfBore;
  return (
    <>
      <HatchPattern id={`${id}-lower`} spacing={4} />
      <HatchPattern id={`${id}-upper`} spacing={8} />
      <defs>
        <clipPath id={`${id}-liquid`}>
          <rect x={0} y={left.y} width={split} height={frame.height} />
          <rect
            x={split}
            y={right.y}
            width={frame.width - split}
            height={frame.height}
          />
        </clipPath>
        <clipPath id={`${id}-light-liquid`}>
          <rect x={0} y={upper.y} width={split} height={left.y - upper.y} />
        </clipPath>
      </defs>
      <polygon
        points={tube}
        fill={`url(#${id}-lower)`}
        clipPath={`url(#${id}-liquid)`}
      />
      <polygon
        points={tube}
        fill={`url(#${id}-upper)`}
        clipPath={`url(#${id}-light-liquid)`}
      />
      <WorldPath points={inside} weight="thin" />
      <WorldPath points={outside} weight="thin" />
      <Line
        from={{ x: -bore / 2, y: interfaceLeft }}
        to={{ x: bore / 2, y: interfaceLeft }}
      />
      {leftSurface !== interfaceLeft && (
        <Line
          from={{ x: -bore / 2, y: leftSurface }}
          to={{ x: bore / 2, y: leftSurface }}
        />
      )}
      <Line
        from={{ x: rightSurface.x - horizontalHalfBore, y: rightSurface.y }}
        to={{ x: rightSurface.x + horizontalHalfBore, y: rightSurface.y }}
      />
      {bulb && (
        <circle
          cx={map(leftTop).x}
          cy={map(leftTop).y - 12}
          r={13}
          fill={theme.paper}
          stroke={theme.ink}
          strokeWidth={theme.stroke.medium}
        />
      )}
      <WorldLabel at={leftTop} text="p₁" dy={bulb ? -36 : -13} italic />
      <WorldLabel
        at={rightTop}
        text={open ? 'Atmosphere' : 'p₂'}
        dy={-16}
        italic={!open}
      />
      {difference !== 0 ? (
        <>
          <Line
            from={{ x: bore / 2, y: interfaceLeft }}
            to={{ x: dimensionX, y: interfaceLeft }}
            dashed
          />
          <Line
            from={{ x: rightSurface.x + horizontalHalfBore, y: rightSurface.y }}
            to={{ x: dimensionX, y: rightSurface.y }}
            dashed
          />
          <Dimension
            from={{ x: dimensionX, y: Math.min(interfaceLeft, rightSurface.y) }}
            to={{ x: dimensionX, y: Math.max(interfaceLeft, rightSurface.y) }}
            offset={-bore}
            label={{ text: `${valueText(Math.abs(difference))} m` }}
          />
        </>
      ) : (
        <>
          <Line
            from={{ x: bore / 2, y: interfaceLeft }}
            to={{ x: rightSurface.x - horizontalHalfBore, y: interfaceLeft }}
            dashed
          />
          <WorldLabel
            at={{ x: dimensionX, y: interfaceLeft }}
            text="Equal levels"
            dx={13}
            dy={-16}
          />
        </>
      )}
    </>
  );
}
