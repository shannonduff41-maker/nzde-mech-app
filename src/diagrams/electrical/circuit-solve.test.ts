import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { solveCircuit } from './circuit-solve';

import type { CircuitElement, CircuitNetlist } from './circuit-layout';

const pair: CircuitNetlist = {
  terminals: ['a', 'b'],
  elements: [
    { id: 'E', kind: 'battery', from: 'a', to: 'b' },
    { id: 'A', kind: 'ammeter', from: 'a', to: 's' },
    { id: 'R1', kind: 'resistor', from: 's', to: 'c' },
    { id: 'R2', kind: 'resistor', from: 'c', to: 'b' },
    { id: 'R3', kind: 'lamp', from: 'c', to: 'b' },
    { id: 'V', kind: 'voltmeter', from: 'c', to: 'b' },
  ],
};

describe('DC netlist solver', () => {
  it('matches a hand calculation for a series resistor feeding a parallel pair', () => {
    // 15 Ω ∥ 10 Ω = 6 Ω, total 16 Ω, I = 12 V ÷ 16 Ω = 0.75 A, group voltage 4.5 V.
    const result = solveCircuit(pair, 12, { R1: 10, R2: 15, R3: 10 });
    expect(result.supplyCurrent).toBeCloseTo(0.75, 12);
    expect(result.supplyPower).toBeCloseTo(9, 12);
    expect(result.voltmeters.V).toBeCloseTo(4.5, 12);
    expect(result.nodes.s).toBeCloseTo(12, 12);
    const [r1, r2, r3] = result.elements;
    expect(r1).toMatchObject({ id: 'R1', ohms: 10 });
    expect(r1?.volts).toBeCloseTo(7.5, 12);
    expect(r1?.watts).toBeCloseTo(5.625, 12);
    expect(r2?.amps).toBeCloseTo(0.3, 12);
    expect(r3?.amps).toBeCloseTo(0.45, 12);
  });

  it('agrees with series–parallel reduction for random resistances', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 48, noNaN: true }),
        fc.array(fc.double({ min: 1, max: 1000, noNaN: true }), {
          minLength: 3,
          maxLength: 3,
        }),
        (supply, [r1 = 1, r2 = 1, r3 = 1]) => {
          const group = (r2 * r3) / (r2 + r3);
          const current = supply / (r1 + group);
          const result = solveCircuit(pair, supply, { R1: r1, R2: r2, R3: r3 });
          expect(result.supplyCurrent).toBeCloseTo(current, 9);
          expect(result.voltmeters.V).toBeCloseTo(current * group, 9);
          const power = result.elements.reduce((sum, e) => sum + e.watts, 0);
          expect(power).toBeCloseTo(result.supplyPower, 9);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('treats fuses and closed switches as joins and open switches as breaks', () => {
    const elements: CircuitElement[] = [
      { id: 'E', kind: 'cell', from: 'p', to: 'n' },
      { id: 'F', kind: 'fuse', from: 'p', to: 'q' },
      { id: 'S1', kind: 'switch', from: 'q', to: 'r' },
      { id: 'R1', kind: 'resistor', from: 'r', to: 'n' },
      { id: 'S2', kind: 'rcd', from: 'q', to: 't', closed: true },
      { id: 'R2', kind: 'resistor', from: 't', to: 'n' },
    ];
    const closed = solveCircuit({ elements, terminals: ['p', 'n'] }, 10, {
      R1: 10,
      R2: 10,
    });
    expect(closed.supplyCurrent).toBeCloseTo(2, 12);
    const open = elements.map((element) =>
      element.id === 'S2' ? { ...element, closed: false } : element,
    );
    expect(
      solveCircuit({ elements: open, terminals: ['p', 'n'] }, 10, {
        R1: 10,
        R2: 10,
      }).supplyCurrent,
    ).toBeCloseTo(1, 12);
    const isolated: CircuitElement[] = [
      ...open,
      { id: 'R3', kind: 'resistor', from: 'x', to: 'y' },
    ];
    expect(() =>
      solveCircuit({ elements: isolated, terminals: ['p', 'n'] }, 10, {
        R1: 10,
        R2: 10,
        R3: 10,
      }),
    ).toThrow('not connected');
  });

  it.each([
    [
      'two sources',
      [...pair.elements, { id: 'E2', kind: 'cell', from: 'c', to: 'b' }],
      { R1: 1, R2: 1, R3: 1 },
      12,
      'exactly one cell or battery',
    ],
    [
      'an AC source',
      [...pair.elements, { id: 'G', kind: 'ac', from: 'c', to: 'b' }],
      { R1: 1, R2: 1, R3: 1 },
      12,
      'DC source',
    ],
    ['a zero supply', pair.elements, { R1: 1, R2: 1, R3: 1 }, 0, 'positive'],
    ['a missing resistance', pair.elements, { R1: 1, R2: 1 }, 12, 'Give R3'],
    [
      'a negative resistance',
      pair.elements,
      { R1: 1, R2: -1, R3: 1 },
      12,
      'Give R2',
    ],
    [
      'a shorted source',
      [...pair.elements, { id: 'A2', kind: 'ammeter', from: 'a', to: 'b' }],
      { R1: 1, R2: 1, R3: 1 },
      12,
      'short-circuited',
    ],
  ] as const)('rejects %s', (_name, elements, resistances, supply, message) => {
    expect(() =>
      solveCircuit(
        {
          elements: elements,
          terminals: ['a', 'b'],
        },
        supply,
        resistances,
      ),
    ).toThrow(message);
  });
});
