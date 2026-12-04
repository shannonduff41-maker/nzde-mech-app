import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Line, valueText, WorldLabel } from '../drawing';
import { Beam } from '../primitives/beam';
import { Body } from '../primitives/body';
import { ForceArrow } from '../primitives/force-arrow';

import type { DiagramMode } from '../theme';

type Section =
  | { shape: 'rectangle'; sides?: [number, number] }
  | { shape: 'annulus'; diameters: [number, number] };

function Annulus({ outer, inner }: { outer: number; inner: number }) {
  const { map, scale, theme } = useDiagram();
  const centre = map({ x: 8.6, y: 1.65 });
  return (
    <>
      <circle
        cx={centre.x}
        cy={centre.y}
        r={0.88 * scale}
        fill={theme.bodyFill}
        stroke={theme.ink}
      />
      <circle
        cx={centre.x}
        cy={centre.y}
        r={(0.88 * scale * inner) / outer}
        fill={theme.paper}
        stroke={theme.ink}
      />
    </>
  );
}

/** Show the two end loads and the section normal to the member axis. */
export function AxialSection({
  section,
  compression,
  force,
  mode,
}: {
  section: Section;
  compression: boolean;
  force?: number;
  mode: DiagramMode;
}) {
  const at = { x: 8.6, y: 1.65 };
  const sides = section.shape === 'rectangle' ? section.sides : undefined;
  const outer = section.shape === 'annulus' ? section.diameters[0] : undefined;
  const inner = section.shape === 'annulus' ? section.diameters[1] : undefined;
  const relativeHeight = sides ? sides[1] / sides[0] : 0.85;
  const height = Math.min(1.8, 1.4 * relativeHeight);
  const f = force === undefined ? 'F' : `${valueText(force)} kN`;
  const material =
    section.shape === 'rectangle' ? 'Rectangular section' : 'Annular section';
  const measure = sides
    ? `${valueText(sides[0])} mm × ${valueText(sides[1])} mm`
    : outer && inner
      ? `⌀ ${valueText(outer)} mm / ⌀ ${valueText(inner)} mm`
      : 'Unknown area A';
  return (
    <Diagram
      title={
        compression
          ? 'Axial compression and loaded section'
          : 'Axial tension and loaded section'
      }
      description={`${material}. ${measure}. Two equal axial forces, ${f} at each end, point ${compression ? 'inwards through flat platens' : 'outwards'}. The end view looks along the loading axis.`}
      world={{ x: 0, y: 0, width: 10.3, height: 3.5 }}
      width={550}
      height={258}
      padding={26}
      mode={mode}
    >
      <Beam from={{ x: 2.05, y: 1.65 }} to={{ x: 5.3, y: 1.65 }} depth={1.05} />
      {compression &&
        [2.05, 5.3].map((x) => (
          <Line key={x} from={{ x, y: 0.72 }} to={{ x, y: 2.58 }} />
        ))}
      {(
        [
          [0.15, 1.95],
          [7.15, 5.4],
        ] as const
      ).map(([edge, end]) => (
        <ForceArrow
          key={edge}
          from={{ x: compression ? edge : end, y: 1.65 }}
          to={{ x: compression ? end : edge, y: 1.65 }}
          label={{ text: f }}
        />
      ))}
      {section.shape === 'annulus' ? (
        <Annulus outer={section.diameters[0]} inner={section.diameters[1]} />
      ) : (
        <Body
          bounds={{ x: at.x - 0.75, y: at.y - height / 2, width: 1.5, height }}
        />
      )}
      <WorldLabel at={{ x: at.x, y: 3.05 }} text="End view" />
      <WorldLabel at={{ x: at.x, y: 0.35 }} dx={-15} text={measure} />
    </Diagram>
  );
}
