import { Diagram } from '../diagram';
import { Dot, Line, WorldLabel } from '../drawing';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

/** Explain the NZ multiple-earthed neutral (MEN) fault return path with an original schematic. */
export function MENDiagram({
  mode,
  showFault = false,
}: {
  mode: DiagramMode;
  showFault?: boolean;
}) {
  return (
    <Diagram
      title="New Zealand multiple-earthed neutral (MEN)"
      mode={mode}
      width={540}
      height={340}
      padding={35}
      world={{ x: 0, y: 0, width: 10, height: 5.3 }}
      description={`A single-phase supply transformer feeds active (A) and neutral (N) to the main switchboard. The removable MEN link joins the neutral bar and the earth bar. The protective earthing conductor (PE) connects exposed load metalwork to the earth bar. Separate electrodes connect the supply neutral and the switchboard earth bar to earth. ${showFault ? 'An active-to-case fault is shown. Current returns mainly via the protective conductor, MEN link and supply neutral to the transformer. The low-impedance metallic loop allows the active-side overcurrent protection to operate.' : 'In normal operation load current returns through neutral.'}`}
    >
      <WorldPath
        points={[
          { x: 2.65, y: 1.3 },
          { x: 2.65, y: 5.1 },
          { x: 6.85, y: 5.1 },
          { x: 6.85, y: 1.3 },
        ]}
        closed
        dash="axis"
        weight="thin"
      />
      <WorldLabel at={{ x: 4.75, y: 5.1 }} dy={-15} text="Main switchboard" />
      <WorldLabel at={{ x: 0.5, y: 4.8 }} text="Supply" />
      <WorldLabel at={{ x: 9.4, y: 4.8 }} text="Load case" />
      <WorldPath
        points={[
          { x: 0.5, y: 3.0 },
          { x: 0.5, y: 2.65 },
          { x: 8.46, y: 2.65 },
        ]}
      />
      <WorldPath
        points={[
          { x: 0.5, y: 3.9 },
          { x: 0.5, y: 4.2 },
          { x: 4.0, y: 4.2 },
        ]}
      />
      <WorldPath
        points={[
          { x: 4, y: 4.2 },
          { x: 4.8, y: 4.2 },
        ]}
      />
      <WorldPath
        points={[
          { x: 4, y: 4.02 },
          { x: 4.8, y: 4.02 },
          { x: 4.8, y: 4.38 },
          { x: 4, y: 4.38 },
        ]}
        closed
      />
      <WorldPath
        points={[
          { x: 4.8, y: 4.2 },
          { x: 8.46, y: 4.2 },
        ]}
      />
      <WorldPath
        points={[
          { x: 0.5, y: 3.9 },
          { x: 0.74, y: 3.8 },
          { x: 0.74, y: 3.7 },
          { x: 0.5, y: 3.6 },
          { x: 0.74, y: 3.5 },
          { x: 0.74, y: 3.4 },
          { x: 0.5, y: 3.3 },
          { x: 0.74, y: 3.2 },
          { x: 0.74, y: 3.1 },
          { x: 0.5, y: 3 },
        ]}
      />
      <WorldPath
        points={[
          { x: 8.05, y: 4.36 },
          { x: 8.05, y: 4.5 },
          { x: 10, y: 4.5 },
          { x: 10, y: 1.4 },
          { x: 8.05, y: 1.4 },
          { x: 8.05, y: 2.48 },
        ]}
      />
      <WorldPath
        points={[
          { x: 8.05, y: 2.82 },
          { x: 8.05, y: 4.04 },
        ]}
      />
      <WorldPath
        points={[
          { x: 8.46, y: 4.2 },
          { x: 9, y: 4.2 },
          { x: 9, y: 3.82 },
        ]}
      />
      <WorldPath
        points={[
          { x: 8.67, y: 3.82 },
          { x: 9.33, y: 3.82 },
          { x: 9.33, y: 3.12 },
          { x: 8.67, y: 3.12 },
        ]}
        closed
      />
      <WorldPath
        points={[
          { x: 9, y: 3.12 },
          { x: 9, y: 2.65 },
          { x: 8.46, y: 2.65 },
        ]}
      />
      <WorldPath
        points={[
          { x: 3.25, y: 1.8 },
          { x: 8.05, y: 1.8 },
        ]}
      />
      <WorldPath
        points={[
          { x: 4.07, y: 2.65 },
          { x: 4.07, y: 2.46 },
          { x: 3.91, y: 2.36 },
          { x: 3.91, y: 2.09 },
          { x: 4.07, y: 1.99 },
          { x: 4.07, y: 1.8 },
        ]}
      />
      <WorldLabel at={{ x: 1.75, y: 4.2 }} dy={-10} text="A" italic={false} />
      <WorldLabel at={{ x: 1.75, y: 2.65 }} dy={-12} text="N" italic={false} />
      <WorldLabel at={{ x: 5.18, y: 2.25 }} dx={8} text="MEN link" />
      <WorldLabel at={{ x: 7.48, y: 1.8 }} dy={-11} text="PE" />
      {[
        { x: 0.5, y: 2.65 },
        { x: 3.25, y: 1.8 },
      ].map(({ x, y }) => (
        <g key={x}>
          <WorldPath
            points={[
              { x, y },
              { x, y: 0.68 },
            ]}
          />
          {[0.68, 0.52, 0.36].map((height, index) => (
            <Line
              key={height}
              from={{ x: x - (0.32 - index * 0.09), y: height }}
              to={{ x: x + (0.32 - index * 0.09), y: height }}
            />
          ))}
        </g>
      ))}
      <WorldLabel at={{ x: 1.87, y: 0 }} text="Earth electrodes" />
      {showFault && (
        <>
          <WorldPath
            points={[
              { x: 9, y: 4.2 },
              { x: 9.45, y: 3.9 },
              { x: 9.45, y: 4.05 },
              { x: 10, y: 3.65 },
            ]}
            dash="hidden"
          />
          <Dot at={{ x: 9, y: 4.2 }} />
          <WorldLabel at={{ x: 9, y: 1.4 }} dy={15} text="Case fault" />
        </>
      )}
      {[
        { x: 0.5, y: 2.65 },
        { x: 4.07, y: 2.65 },
        { x: 4.07, y: 1.8 },
        { x: 3.25, y: 1.8 },
        { x: 8.05, y: 1.8 },
      ].map((point) => (
        <Dot key={`${String(point.x)},${String(point.y)}`} at={point} />
      ))}
    </Diagram>
  );
}
