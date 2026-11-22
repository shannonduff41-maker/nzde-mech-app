import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { layoutCircuit } from './circuit-layout';

import type { CircuitElement, CircuitNetlist } from './circuit-layout';

function network(
  count: number,
  split: readonly number[],
  parallels: readonly boolean[],
): Required<CircuitNetlist> {
  let node = 1;
  let id = 0;
  function build(size: number, a: string, b: string): CircuitElement[] {
    const index = id++;
    if (size === 1)
      return [
        {
          id: `R${String(index)}`,
          kind: 'resistor',
          from: a,
          to: b,
          label: `R${String(index)} 220 Ω`,
        },
      ];
    const left = 1 + ((split[index] ?? 0) % (size - 1));
    const parallel = parallels[index] ?? false;
    const middle = parallel ? b : `n${String(node++)}`;
    return [
      ...build(left, a, middle),
      ...build(size - left, parallel ? a : middle, b),
    ];
  }
  return { elements: build(count, 'in', 'out'), terminals: ['in', 'out'] };
}

describe('series–parallel netlist layout', () => {
  it('keeps every symbol and label in a disjoint box, for random nested layouts with up to six elements', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.array(fc.integer({ min: 0, max: 10 }), {
          minLength: 11,
          maxLength: 11,
        }),
        fc.array(fc.boolean(), { minLength: 11, maxLength: 11 }),
        fc.integer({ min: 0, max: 63 }),
        (size, splits, parallel, flips) => {
          const { elements, terminals } = network(size, splits, parallel);
          const reordered = [...elements]
            .reverse()
            .map((element, index) =>
              flips & (1 << index)
                ? { ...element, from: element.to, to: element.from }
                : element,
            );
          const layout = layoutCircuit({ elements: reordered, terminals });
          expect(
            new Set(layout.symbols.map(({ element }) => element.id)),
          ).toEqual(new Set(elements.map(({ id }) => id)));
          for (const [index, { box, element }] of layout.symbols.entries()) {
            expect(box.x).toBeGreaterThan(0);
            expect(box.x + box.width).toBeLessThan(layout.width);
            for (const { box: other } of layout.symbols.slice(index + 1)) {
              expect(
                box.x + box.width <= other.x ||
                  other.x + other.width <= box.x ||
                  box.y + box.height <= other.y ||
                  other.y + other.height <= box.y,
              ).toBe(true);
            }
            for (const wire of layout.wires.filter(
              (wire) => wire.owner !== element.id,
            )) {
              const { from, to } = wire;
              expect(
                Math.max(from.x, to.x) <= box.x ||
                  Math.min(from.x, to.x) >= box.x + box.width ||
                  Math.max(from.y, to.y) <= box.y ||
                  Math.min(from.y, to.y) >= box.y + box.height,
              ).toBe(true);
            }
          }
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('keeps the first terminal of a cell positive even if the cell is traversed backwards', () => {
    const layout = layoutCircuit({
      terminals: ['a', 'b'],
      elements: [{ id: 'E', kind: 'cell', from: 'b', to: 'a' }],
    });
    expect(layout.symbols[0]?.reversed).toBe(true);
  });

  it('rejects an unreducible bridge, a self-loop and repeated IDs', () => {
    const bridge = ['ab', 'ac', 'bc', 'bd', 'cd'].map((id): CircuitElement => ({
      id,
      kind: 'resistor',
      from: id.charAt(0),
      to: id.charAt(1),
    }));
    expect(() =>
      layoutCircuit({ terminals: ['a', 'd'], elements: bridge }),
    ).toThrow(/series–parallel/);
    expect(() =>
      layoutCircuit({
        elements: [{ id: 'X', kind: 'lamp', from: 'a', to: 'a' }],
      }),
    ).toThrow();
    expect(() =>
      layoutCircuit({ elements: [...bridge, ...bridge.slice(0, 1)] }),
    ).toThrow();
  });
});
