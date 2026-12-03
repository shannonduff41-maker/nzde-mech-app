import { Diagram } from '../diagram';
import { WorldLabel } from '../drawing';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

const slides = [
  { name: 'A', x: 0, y: 4 },
  { name: 'B', x: 6, y: 4 },
  { name: 'C', x: 0, y: 0 },
  { name: 'D', x: 6, y: 0 },
];

/** Four schematic slides for judging density, contrast and label placement. */
export function SlidePreviews({ mode }: { mode: DiagramMode }) {
  return (
    <Diagram
      title="Four slide layouts"
      description="A has a title and seven closely spaced lines. B has a diagram with faint text. C has chart labels that touch. D uses a single heading above a large, plainly labelled chart."
      mode={mode}
      width={600}
      height={410}
      padding={24}
      world={{ x: 0, y: 0, width: 11, height: 7.5 }}
    >
      {slides.map(({ name, x, y }) => (
        <g key={name}>
          <WorldPath
            points={[
              { x, y },
              { x: x + 5, y },
              { x: x + 5, y: y + 3.5 },
              { x, y: y + 3.5 },
              { x, y },
            ]}
          />
          <WorldLabel at={{ x: x + 0.45, y: y + 3 }} text={name} />
        </g>
      ))}
      {Array.from({ length: 7 }, (_, row) => {
        const y = 6.4 - row * 0.29;
        return (
          <WorldPath
            key={row}
            weight="thin"
            points={[
              { x: 0.4, y },
              { x: row === 6 ? 3.2 : 4.6, y },
            ]}
          />
        );
      })}
      <WorldPath
        points={[
          { x: 7, y: 4.6 },
          { x: 9.9, y: 4.6 },
          { x: 9.9, y: 6.7 },
          { x: 7, y: 4.6 },
        ]}
      />
      <g opacity={0.24}>
        <WorldLabel at={{ x: 8.8, y: 5.4 }} text="Gap" />
      </g>
      <WorldPath
        points={[
          { x: 1, y: 2.5 },
          { x: 1, y: 0.8 },
          { x: 4.4, y: 0.8 },
        ]}
      />
      <WorldPath
        points={[
          { x: 1, y: 1.2 },
          { x: 2.3, y: 2.1 },
          { x: 3.3, y: 1.8 },
          { x: 4.4, y: 2.4 },
        ]}
      />
      {['Test 1', 'Test 2', 'Test 3'].map((text, i) => (
        <WorldLabel
          key={text}
          at={{ x: 1.5 + i * 0.65, y: 0.35 }}
          text={text}
        />
      ))}
      <WorldLabel at={{ x: 8.75, y: 2.93 }} text="Check time fell" />
      <WorldPath
        points={[
          { x: 6.65, y: 2.4 },
          { x: 6.65, y: 0.72 },
          { x: 10.6, y: 0.72 },
        ]}
      />
      <WorldPath
        points={[
          { x: 6.9, y: 1.9 },
          { x: 9.95, y: 1.9 },
        ]}
        weight="heavy"
      />
      <WorldPath
        points={[
          { x: 6.9, y: 1.15 },
          { x: 8.6, y: 1.15 },
        ]}
        weight="heavy"
      />
      <WorldLabel at={{ x: 8.45, y: 0.35 }} text="Time (s)" />
    </Diagram>
  );
}
