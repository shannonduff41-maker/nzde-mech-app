import { Diagram } from '../diagram';
import { WorldLabel } from '../drawing';
import { ForceArrow } from '../primitives/force-arrow';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

const stages = [
  { name: 'Generation', note: 'Power station' },
  { name: 'Step-up transformer', note: 'Raises AC voltage' },
  { name: 'Transmission', note: 'Example: 220 kV' },
  { name: 'Step-down transformer', note: 'Lowers AC voltage' },
  { name: 'Local distribution', note: 'To customers' },
];

/** Trace a representative NZ AC supply path from generation through to distribution. */
export function GridTransmission({ mode }: { mode: DiagramMode }) {
  return (
    <Diagram
      title="From generator to local distribution"
      mode={mode}
      width={420}
      height={430}
      padding={32}
      world={{ x: 0, y: 0, width: 4, height: 7.3 }}
      description="A generator feeds a step-up transformer. The National Grid carries power at a high AC voltage, for example 220 kV, which reduces current and resistive losses for the same power and power factor. Step-down transformers bring the voltage down for local distribution. Local transformers can supply 230 V between active and neutral to households."
    >
      {stages.map(({ name, note }, index) => {
        const y = 6.65 - index * 1.5;
        return (
          <g key={name}>
            <WorldPath
              points={[
                { x: 0, y: y - 0.49 },
                { x: 4, y: y - 0.49 },
                { x: 4, y: y + 0.49 },
                { x: 0, y: y + 0.49 },
              ]}
              closed
            />
            <WorldLabel at={{ x: 2, y }} dy={-9} text={name} />
            <WorldLabel at={{ x: 2, y }} dy={10} text={note} />
            {index < stages.length - 1 && (
              <ForceArrow
                from={{ x: 2, y: y - 0.49 }}
                to={{ x: 2, y: y - 1.01 }}
                monochrome
              />
            )}
          </g>
        );
      })}
    </Diagram>
  );
}
