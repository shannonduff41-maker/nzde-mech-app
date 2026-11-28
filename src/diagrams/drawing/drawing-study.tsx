import { Diagram } from '../diagram';
import { WorldLabel } from '../drawing';
import { studyMarkers } from './study-variants';
import { DimensionLine } from '../primitives/dimension-line';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DrawingStudyVariant } from './study-variants';
import type { Point } from '../geometry';
import type { DiagramMode } from '../theme';
import type { ReactNode } from 'react';

const info: Record<DrawingStudyVariant, [string, string]> = {
  'isometric-circle': [
    'Circle on an isometric face',
    'A square viewed from above at an isometric angle becomes a rhombus. The ellipse touches the midpoint of each side.',
  ],
  'projection-symbols': [
    'First-angle and third-angle projection symbols',
    'A shows the truncated cone profile followed by two concentric circles. B has the same circles on the left of that profile. Both profiles have their smaller end on the left.',
  ],
  'line-types': [
    'Orthographic drawing of a plate with a concealed bore',
    'A identifies the heavy continuous upper outline, B the short dashed upper bore wall, C the long dash–dot bore axis, and D the thin continuous length dimension below the plate.',
  ],
  'dimension-errors': [
    'Marked-up bracket drawing for a dimension audit',
    'The dimensions are in millimetres. A marks a second 80 width, B marks the step with its height unspecified, C marks dimension arrows crossing a datum extension, D marks the lower 80 width, and E marks the height labelled 2.5 cm.',
  ],
  'full-section': [
    'Section A–A through a block with a straight bore',
    'Two hatched strips show the metal reached by the cutting plane. A centre line runs down the middle of the open bore.',
  ],
  'concept-sketch': [
    'Concept sketch of a fold-down work shelf',
    'The shelf extends right from a wall bracket. A callout points to the hinge at the wall and another to the shelf edge where the user lifts it.',
  ],
};

function pts(coordinates: readonly (readonly [number, number])[]): Point[] {
  return coordinates.map(([x, y]) => ({ x, y }));
}

function round(cx: number, cy: number, rx: number, ry = rx) {
  return Array.from({ length: 65 }, (_, index) => {
    const angle = (index * Math.PI) / 32;
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
  });
}

function Annotation({ x, y, text }: { x: number; y: number; text: string }) {
  return <WorldLabel at={{ x, y }} text={text} />;
}

function ProjectionSymbols() {
  return (
    <>
      {[
        { x: 22, circle: 102 },
        { x: 231, circle: 194 },
      ].map(({ x, circle }) => (
        <g key={x}>
          <WorldPath
            points={pts([
              [x, 62],
              [x, 88],
              [x + 37, 100],
              [x + 37, 50],
            ])}
            closed
          />
          <WorldPath points={round(circle, 75, 25)} closed />
          <WorldPath points={round(circle, 75, 13)} closed weight="thin" />
        </g>
      ))}
      <Annotation x={73} y={24} text="A" />
      <Annotation x={225} y={24} text="B" />
    </>
  );
}

function LineTypes() {
  return (
    <>
      <WorldPath
        points={pts([
          [22, 43],
          [273, 43],
          [273, 111],
          [22, 111],
        ])}
        closed
        weight="heavy"
      />
      {[67, 93].map((y) => (
        <WorldPath
          key={y}
          points={pts([
            [22, y],
            [273, y],
          ])}
          dash="hidden"
          weight="thin"
        />
      ))}
      <WorldPath
        points={pts([
          [11, 80],
          [287, 80],
        ])}
        dash="centre"
        weight="thin"
      />
      <DimensionLine
        from={{ x: 22, y: 43 }}
        to={{ x: 273, y: 43 }}
        offset={-23}
        label={{ text: '95' }}
      />
    </>
  );
}

function DimensionAudit() {
  return (
    <>
      <WorldPath
        points={pts([
          [30, 52],
          [250, 52],
          [250, 122],
          [152, 122],
          [152, 88],
          [30, 88],
        ])}
        closed
        weight="heavy"
      />
      <DimensionLine
        from={{ x: 30, y: 52 }}
        to={{ x: 250, y: 52 }}
        offset={-28}
        label={{ text: '80' }}
      />
      <DimensionLine
        from={{ x: 30, y: 88 }}
        to={{ x: 250, y: 88 }}
        offset={60}
        label={{ text: '80' }}
      />
      <DimensionLine
        from={{ x: 250, y: 52 }}
        to={{ x: 250, y: 122 }}
        offset={-24}
        label={{ text: '2.5 cm' }}
      />
      <DimensionLine
        from={{ x: 152, y: 122 }}
        to={{ x: 250, y: 122 }}
        offset={-23}
        label={{ text: '36' }}
      />
      <WorldPath
        points={pts([
          [209, 52],
          [209, 132],
        ])}
        weight="thin"
      />
    </>
  );
}

function FullSection() {
  return (
    <>
      {[32, 176].map((left) => {
        const polygon = pts([
          [left, 45],
          [left + 92, 45],
          [left + 92, 118],
          [left, 118],
        ]);
        return (
          <g key={left}>
            <Hatch bounds={{ x: left, y: 45, width: 92, height: 73 }} />
            <WorldPath points={polygon} closed weight="heavy" />
          </g>
        );
      })}
      <WorldPath
        points={pts([
          [150, 32],
          [150, 130],
        ])}
        dash="centre"
        weight="thin"
      />
      <Annotation x={150} y={18} text="Section A–A" />
    </>
  );
}

function ConceptShelf() {
  return (
    <>
      <WorldPath
        points={pts([
          [71, 66],
          [71, 121],
          [137, 143],
          [137, 90],
          [71, 66],
          [185, 36],
          [251, 61],
          [137, 90],
        ])}
        weight="heavy"
      />
      <WorldPath
        points={pts([
          [103, 120],
          [86, 145],
          [53, 145],
        ])}
        weight="thin"
      />
      <WorldPath
        points={pts([
          [185, 36],
          [217, 24],
          [255, 24],
        ])}
        weight="thin"
      />
      <Annotation x={40} y={154} text="Hinge" />
      <Annotation x={248} y={13} text="Lift here" />
    </>
  );
}

function StudyLines({ variant }: { variant: DrawingStudyVariant }) {
  switch (variant) {
    case 'isometric-circle':
      return (
        <>
          <WorldPath
            points={pts([
              [54, 82],
              [150, 137],
              [246, 82],
              [150, 27],
            ])}
            closed
            weight="thin"
          />
          <WorldPath
            points={round(150, 82, 96 / Math.sqrt(2), 55 / Math.sqrt(2))}
            closed
            weight="heavy"
          />
          <WorldPath
            points={pts([
              [54, 82],
              [246, 82],
            ])}
            dash="centre"
            weight="thin"
          />
          <WorldPath
            points={pts([
              [150, 27],
              [150, 137],
            ])}
            dash="centre"
            weight="thin"
          />
        </>
      );
    case 'projection-symbols':
      return <ProjectionSymbols />;
    case 'line-types':
      return <LineTypes />;
    case 'dimension-errors':
      return <DimensionAudit />;
    case 'full-section':
      return <FullSection />;
    case 'concept-sketch':
      return <ConceptShelf />;
  }
}

function MarkerLeaders({
  variant,
  labelled,
}: {
  variant: 'line-types' | 'dimension-errors';
  labelled: boolean;
}) {
  return Object.entries(studyMarkers[variant]).map(([id, { at, feature }]) => (
    <g key={id}>
      <WorldPath points={[at, feature]} weight="thin" />
      {labelled && <WorldLabel at={at} text={id.toUpperCase()} />}
    </g>
  ));
}

/** An original technical drawing with an optional HTML interaction layer. */
export function DrawingStudy({
  variant,
  mode,
  overlay,
  description,
}: {
  variant: DrawingStudyVariant;
  mode: DiagramMode;
  overlay?: ReactNode;
  description?: string;
}) {
  const [title, alternative] = info[variant];
  return (
    <Diagram
      title={title}
      description={description ?? alternative}
      mode={mode}
      width={370}
      height={
        variant === 'line-types' || variant === 'dimension-errors' ? 266 : 224
      }
      padding={16}
      world={
        variant === 'line-types' || variant === 'dimension-errors'
          ? {
              x: 0,
              y: -16,
              width: variant === 'dimension-errors' ? 340 : 310,
              height: 208,
            }
          : { x: 0, y: 0, width: 310, height: 166 }
      }
      overlay={overlay}
    >
      <StudyLines variant={variant} />
      {(variant === 'line-types' || variant === 'dimension-errors') && (
        <MarkerLeaders variant={variant} labelled={!overlay} />
      )}
    </Diagram>
  );
}
