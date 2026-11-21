import { cleanup, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Diagram } from '../diagram';
import { labelBounds } from '../geometry';
import { diagramTheme, highContrastDiagramTheme } from '../theme';
import { AngleArc } from './angle-arc';
import { Axes } from './axes';
import { Beam } from './beam';
import { Body } from './body';
import { Dimension } from './dimension';
import { FigureTag } from './figure-tag';
import { ForceArrow, forceLabel } from './force-arrow';
import { Hatch } from './hatch';
import { Label } from './label';
import { MomentArrow } from './moment-arrow';
import { Support } from './support';

import type { DiagramMode } from '../theme';
import type { ReactNode } from 'react';

afterEach(cleanup);

const centre = { x: 0, y: 0 };
const world = { x: -5, y: -5, width: 10, height: 10 };
const title = 'Forces on a block';
const description = 'A force points from the block towards the upper right.';

function draw(children: ReactNode, mode: DiagramMode = 'light') {
  const { getByRole } = render(
    <Diagram
      title={title}
      description={description}
      world={world}
      mode={mode}
      width={300}
      height={200}
      padding={20}
    >
      {children}
    </Diagram>,
  );
  return getByRole('img', { name: title, description });
}

function required(parent: Element, selector: string) {
  const element = parent.querySelector(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
}

function readTriangle(polygon: Element) {
  const points = polygon
    .getAttribute('points')
    ?.split(' ')
    .map((point) => {
      const [x, y] = point.split(',').map(Number);
      if (x === undefined || y === undefined) throw new Error('Missing point');
      return { x, y };
    });
  const [tip, a, b] = points ?? [];
  if (!tip || !a || !b || points?.length !== 3)
    throw new Error('Expected three points');
  const firstSide = Math.hypot(tip.x - a.x, tip.y - a.y);
  const secondSide = Math.hypot(tip.x - b.x, tip.y - b.y);
  expect(firstSide).toBeGreaterThan(0);
  expect(firstSide).toBeCloseTo(secondSide, 10);
  expect(
    Math.abs((a.x - tip.x) * (b.y - tip.y) - (a.y - tip.y) * (b.x - tip.x)),
  ).toBeGreaterThan(0);
  return { tip, a, b };
}

describe('SVG diagrams', () => {
  it('associates every title and description with its own SVG', () => {
    const a = draw(<Label at={centre} label={{ text: 'x' }} />);
    const { getByRole } = render(
      <Diagram
        title="Another figure"
        description="Another description"
        world={world}
      >
        <g />
      </Diagram>,
    );
    const b = getByRole('img', {
      name: 'Another figure',
      description: 'Another description',
    });
    expect(required(a, 'title').textContent).toBe(title);
    expect(required(a, 'desc').textContent).toBe(description);
    expect(a.getAttribute('aria-labelledby')).toBe(required(a, 'title').id);
    expect(a.getAttribute('aria-describedby')).toBe(required(a, 'desc').id);
    expect(required(a, 'title').id).not.toBe(required(b, 'title').id);
  });

  it.each(['light', 'high-contrast'] satisfies DiagramMode[])(
    'draws a filled force arrow with the exact tip and a heavier shaft in %s',
    (mode) => {
      const svg = draw(
        <>
          <Body bounds={{ x: -1, y: -1, width: 2, height: 1 }} />
          <ForceArrow
            from={centre}
            to={{ x: 3, y: 2 }}
            label={{ text: '3 kN' }}
          />
        </>,
        mode,
      );
      const theme = mode === 'light' ? diagramTheme : highContrastDiagramTheme;
      const outline = required(svg, 'rect[stroke]');
      const shaft = required(svg, 'line');
      const head = required(svg, 'polygon');
      const { tip, a, b } = readTriangle(head);
      expect(tip).toEqual({ x: 198, y: 68 });
      expect(shaft.getAttribute('x1')).toBe('150');
      expect(shaft.getAttribute('y1')).toBe('100');
      expect(Number(shaft.getAttribute('x2'))).toBeCloseTo((a.x + b.x) / 2);
      expect(Number(shaft.getAttribute('y2'))).toBeCloseTo((a.y + b.y) / 2);
      expect(head.getAttribute('fill')).toBe(shaft.getAttribute('stroke'));
      expect(head.getAttribute('fill')).toBe(theme.force);
      expect(outline.getAttribute('fill')).toBe(theme.bodyFill);
      expect(Number(shaft.getAttribute('stroke-width'))).toBe(
        theme.stroke.heavy,
      );
      expect(Number(shaft.getAttribute('stroke-width'))).toBeGreaterThan(
        Number(outline.getAttribute('stroke-width')),
      );
      expect(within(svg).getByText('3 kN').getAttribute('font-style')).toBe(
        'normal',
      );
      const width = Math.hypot(a.x - b.x, a.y - b.y);
      expect(width).toBeCloseTo(3 * theme.stroke.heavy);
    },
  );

  it('uses a dashed resultant and moves its label clear of an occupied box', () => {
    const label = { text: 'R' };
    const expected = forceLabel(
      { x: 150, y: 100 },
      { x: 198, y: 100 },
      label,
      diagramTheme.font.size,
    );
    const svg = draw(
      <ForceArrow
        from={centre}
        to={{ x: 3, y: 0 }}
        label={label}
        dashed
        avoid={[labelBounds(expected)]}
      />,
    );
    expect(required(svg, 'line').getAttribute('stroke-dasharray')).toBe(
      diagramTheme.dash.axis,
    );
    expect(Number(within(svg).getByText('R').getAttribute('y'))).toBeLessThan(
      expected.at.y,
    );
  });

  it('follows the requested clockwise and anticlockwise moment sweeps', () => {
    const svg = draw(
      <>
        <MomentArrow centre={centre} radius={2} start={0} sweep={90} />
        <MomentArrow centre={centre} radius={2} start={0} sweep={-90} />
      </>,
    );
    const paths = [...svg.querySelectorAll('path')];
    expect(paths[0]?.getAttribute('d')).toMatch(/ A 32 32 0 0 0 /);
    expect(paths[1]?.getAttribute('d')).toMatch(/ A 32 32 0 0 1 /);
    const heads = svg.querySelectorAll('polygon');
    expect(readTriangle(required(svg, 'polygon')).tip.y).toBe(68);
    const clockwise = heads.item(1);
    expect(readTriangle(clockwise).tip.y).toBe(132);
    expect(clockwise.getAttribute('fill')).toBe(diagramTheme.force);
  });

  it('draws dimension witnesses with overshoot and moves the heads outside a short span', () => {
    const svg = draw(
      <Dimension
        from={centre}
        to={{ x: 0.25, y: 0 }}
        offset={1}
        label={{ text: '0.25 m' }}
      />,
    );
    const witness = required(svg, 'line');
    expect(witness.getAttribute('y1')).toBe('97');
    expect(witness.getAttribute('y2')).toBe('79');
    expect(svg.querySelectorAll('line')).toHaveLength(3);
    const heads = svg.querySelectorAll('polygon');
    const left = readTriangle(heads.item(0));
    const right = readTriangle(heads.item(1));
    expect(left.a.x).toBeLessThan(left.tip.x);
    expect(right.a.x).toBeGreaterThan(right.tip.x);
    expect(heads.item(0).getAttribute('fill')).toBe(diagramTheme.axis);
  });

  it('renders only meaningful geometry for coincident or zero-sweep geometry', () => {
    const svg = draw(
      <>
        <ForceArrow from={centre} to={centre} label={{ text: 'F' }} />
        <Beam from={centre} to={centre} />
        <Dimension
          from={centre}
          to={centre}
          offset={1}
          label={{ text: '0 m' }}
        />
        <AngleArc
          centre={centre}
          radius={1}
          start={0}
          sweep={0}
          label={{ text: '0°' }}
        />
        <MomentArrow centre={centre} radius={0} start={0} sweep={90} />
        <Axes origin={centre} xLength={0} yLength={0} />
      </>,
    );
    expect(svg.querySelectorAll('line, path, polygon, text')).toHaveLength(0);
  });

  it('draws dashed axes, a thin angle marker and a shallow beam', () => {
    const svg = draw(
      <>
        <Axes origin={centre} xLength={3} yLength={2} originLabel />
        <AngleArc
          centre={centre}
          radius={1}
          start={0}
          sweep={45}
          label={{ text: '45°' }}
        />
        <Beam from={centre} to={{ x: 3, y: 0 }} />
      </>,
    );
    const lines = [...svg.querySelectorAll('line')];
    expect(lines.map((line) => line.getAttribute('stroke-dasharray'))).toEqual([
      diagramTheme.dash.axis,
      diagramTheme.dash.axis,
    ]);
    const heads = [...svg.querySelectorAll('polygon')];
    expect(heads.map((head) => readTriangle(head).tip)).toEqual([
      { x: 198, y: 100 },
      { x: 150, y: 68 },
    ]);
    for (const head of heads) {
      expect(head.getAttribute('fill')).toBe(diagramTheme.axis);
    }
    expect(required(svg, 'path').getAttribute('stroke-width')).toBe(
      String(diagramTheme.stroke.thin),
    );
    const beam = required(svg, 'rect[stroke]');
    expect(
      Number(beam.getAttribute('width')) / Number(beam.getAttribute('height')),
    ).toBe(12);
    expect(within(svg).getByText('x').getAttribute('font-style')).toBe(
      'italic',
    );
    expect(within(svg).getByText('O').getAttribute('font-style')).toBe(
      'normal',
    );
  });

  it('clips each hatch to its own rectangle and renders all four support symbols', () => {
    const svg = draw(
      <>
        <Hatch bounds={{ x: -3, y: -2, width: 6, height: 1 }} />
        <Support at={{ x: -4, y: 0 }} kind="pin" />
        <Support at={{ x: -1, y: 0 }} kind="roller" />
        <Support at={{ x: 1, y: 0 }} kind="fixed" rotation={-90} />
        <Support at={{ x: 4, y: 0 }} kind="smooth" />
        <FigureTag at={centre} number="4/6" />
      </>,
    );
    const patterns = [...svg.querySelectorAll('pattern')];
    expect(new Set(patterns.map(({ id }) => id)).size).toBe(4);
    for (const { id } of patterns) {
      expect(
        required(svg, `[id="${id}"]`).getAttribute('patternTransform'),
      ).toBe('rotate(45)');
      expect(
        required(svg, `rect[fill="url(#${id})"]`).hasAttribute('height'),
      ).toBe(true);
    }
    expect(svg.querySelectorAll('circle')).toHaveLength(3);
    expect(required(svg, 'g[transform$="rotate(90)"] line')).toBeTruthy();
    expect(required(svg, 'path[d*="Q"]').getAttribute('stroke-width')).toBe(
      '2.6',
    );
    expect(within(svg).getByText('FIGURE 4/6').getAttribute('fill')).toBe(
      diagramTheme.onFigureTag,
    );
  });

  it('provides an SVG text fallback for KaTeX and for invalid TeX', () => {
    const svg = draw(
      <>
        <Label
          at={centre}
          label={{ text: 'F/A', tex: String.raw`\frac{F}{A}` }}
        />
        <Label
          at={centre}
          label={{ text: 'plain fallback', tex: String.raw`\frac{` }}
        />
      </>,
    );
    expect(required(svg, 'switch foreignObject math mfrac')).toBeTruthy();
    expect(required(svg, 'switch > text').textContent).toBe('F/A');
    expect(within(svg).getByText('plain fallback').localName).toBe('text');
  });
});
