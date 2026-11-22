import { useId } from 'react';

import { useDiagram } from '../diagram-context';
import { HatchPattern } from './hatch-pattern';

import type { Point } from '../geometry';

export type SupportKind = 'pin' | 'roller' | 'fixed' | 'smooth';

/** Draw a support at its attachment point, rotated anticlockwise in Cartesian degrees. */
export function Support({
  at,
  kind,
  rotation = 0,
}: {
  at: Point;
  kind: SupportKind;
  rotation?: number;
}) {
  const { map, theme } = useDiagram();
  const id = useId();
  const { x, y } = map(at);
  const stroke = { stroke: theme.ink, strokeWidth: theme.stroke.medium };
  const ground = kind === 'pin' ? 20 : kind === 'roller' ? 16 : 0;

  return (
    <g
      transform={`translate(${String(x)} ${String(y)}) rotate(${String(-rotation)})`}
    >
      {kind === 'smooth' ? (
        <path
          d="M -20 8 Q 0 -8 20 8"
          stroke={theme.ink}
          strokeWidth={theme.stroke.heavy}
          fill={theme.noPaint}
        />
      ) : (
        <>
          <HatchPattern id={id} spacing={3.4} />
          <rect x={-20} y={ground} width={40} height={7} fill={`url(#${id})`} />
          <line x1={-20} x2={20} y1={ground} y2={ground} {...stroke} />
          {kind === 'pin' && (
            <>
              <path
                d="M 0 0 L -13 20 H 13 Z"
                fill={theme.bodyFill}
                {...stroke}
              />
              <circle r={3.5} fill={theme.ink} />
            </>
          )}
          {kind === 'roller' && (
            <>
              <line x1={-15} x2={15} y1={0} y2={0} {...stroke} />
              <circle cx={-8} cy={8} r={8} fill={theme.paper} {...stroke} />
              <circle cx={8} cy={8} r={8} fill={theme.paper} {...stroke} />
            </>
          )}
        </>
      )}
    </g>
  );
}
