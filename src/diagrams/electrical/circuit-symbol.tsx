import { useDiagram } from '../diagram-context';
import { WorldLabel } from '../drawing';
import { symbolHalfWidth } from './circuit-layout';

import type { CircuitSymbol as SymbolPlacement } from './circuit-layout';

const sine = Array.from({ length: 17 }, (_, index) => {
  const phase = index / 16;
  return `${String(16 * phase - 8)},${String(-4 * Math.sin(2 * Math.PI * phase))}`;
}).join(' ');

/** Draw the IEC-style symbol within the box reserved by the layout. */
export function CircuitSymbol({ symbol }: { symbol: SymbolPlacement }) {
  const { map, scale, theme } = useDiagram();
  const { at, element, reversed, label } = symbol;
  const centre = map(at);
  const { kind, closed } = element;
  const wire = (x1: number, x2: number) => (
    <line x1={x1} x2={x2} y1={0} y2={0} />
  );
  const lead = symbolHalfWidth;
  let drawing;
  switch (kind) {
    case 'cell':
    case 'battery': {
      const plates = kind === 'cell' ? [-3, 3] : [-9, -3, 3, 9];
      drawing = (
        <g transform={reversed ? 'scale(-1 1)' : undefined}>
          {wire(-lead, plates[0] ?? 0)}
          {wire(plates.at(-1) ?? 0, lead)}
          {plates.map((x, index) => (
            <line
              key={x}
              x1={x}
              x2={x}
              y1={index % 2 ? -6 : -12}
              y2={index % 2 ? 6 : 12}
            />
          ))}
        </g>
      );
      break;
    }
    case 'resistor':
    case 'fuse':
      drawing = (
        <>
          <rect x={-lead} y={-6} width={2 * lead} height={12} />
          {kind === 'fuse' && wire(-lead, lead)}
        </>
      );
      break;
    case 'lamp':
    case 'ammeter':
    case 'voltmeter':
    case 'ac':
      drawing = (
        <>
          {wire(-lead, -12)}
          {wire(12, lead)}
          <circle r={12} />
          {kind === 'lamp' && (
            <path d="M -8.5 -8.5 L 8.5 8.5 M -8.5 8.5 L 8.5 -8.5" />
          )}
          {kind === 'ac' && <polyline points={sine} />}
          {(kind === 'ammeter' || kind === 'voltmeter') && (
            <text
              y={5}
              textAnchor="middle"
              fontSize={15 / scale}
              fill={theme.ink}
              stroke={theme.noPaint}
            >
              {kind === 'ammeter' ? 'A' : 'V'}
            </text>
          )}
        </>
      );
      break;
    case 'switch':
    case 'rcd':
      drawing = (
        <>
          {wire(-lead, -12)}
          {wire(12, lead)}
          <circle cx={-10} r={2} />
          <circle cx={10} r={2} />
          <path d={closed ? 'M -8 0 H 8' : 'M -9 -2 L 9 -11'} />
          {kind === 'rcd' && (
            <text
              x={0}
              y={17}
              textAnchor="middle"
              fontStyle="italic"
              fill={theme.ink}
              stroke={theme.noPaint}
              fontSize={15 / scale}
            >
              ΔI
            </text>
          )}
        </>
      );
      break;
  }
  return (
    <>
      <g
        transform={`translate(${String(centre.x)} ${String(centre.y)}) scale(${String(scale)})`}
        fill={theme.noPaint}
        stroke={theme.ink}
        strokeWidth={theme.stroke.medium / scale}
      >
        {drawing}
      </g>
      <WorldLabel at={at} text={label} dy={-23} />
    </>
  );
}
