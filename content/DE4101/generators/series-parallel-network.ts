import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';
import { matchesRounded } from '../../../src/engine/marking/numeric-policy.ts';

import type { StepMark } from '../../../src/engine/marking/types.ts';

/** Preferred E12 resistor values in ohms that keep currents readable for a 6–48 V supply. */
export const resistorValues = [
  10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82, 100, 120, 150, 180, 220,
] as const;
export const supplyValues = [6, 9, 12, 24, 48] as const;

const Ohms = z.union(resistorValues.map((value) => z.literal(value)));
const Volts = z.union(supplyValues.map((value) => z.literal(value)));

/**
 * Three reducible layouts, one per difficulty, each fed through an ammeter:
 * - intro: R1 in series with R2 ∥ R3
 * - core: R1 in series with (R2 + R3) ∥ R4
 * - exam: R1, then R2 ∥ R3 ∥ R4, then R5, all in series
 * The voltmeter is across the parallel group and branch questions use R2.
 */
const Parameters = z.discriminatedUnion('layout', [
  z.strictObject({
    layout: z.literal('intro'),
    V: Volts,
    R: z.tuple([Ohms, Ohms, Ohms]),
  }),
  z.strictObject({
    layout: z.literal('core'),
    V: Volts,
    R: z.tuple([Ohms, Ohms, Ohms, Ohms]),
  }),
  z.strictObject({
    layout: z.literal('exam'),
    V: Volts,
    R: z.tuple([Ohms, Ohms, Ohms, Ohms, Ohms]),
  }),
]);
type Parameters = z.infer<typeof Parameters>;

const Answer = z.strictObject({
  total: z.number(),
  current: z.number(),
  groupVoltage: z.number(),
  branchCurrent: z.number(),
  power: z.number(),
});
type Answer = z.infer<typeof Answer>;
const answerKeys = Answer.keyof().options;

const parallel = (...values: number[]) =>
  1 / values.reduce((sum, value) => sum + 1 / value, 0);

/** Series–parallel reduction, step by step as a learner would do it. */
function solve(p: Parameters): Answer {
  let series: number;
  let group: number;
  let branchPath: number;
  switch (p.layout) {
    case 'intro': {
      const [r1, r2, r3] = p.R;
      series = r1;
      group = parallel(r2, r3);
      branchPath = r2;
      break;
    }
    case 'core': {
      const [r1, r2, r3, r4] = p.R;
      series = r1;
      group = parallel(r2 + r3, r4);
      branchPath = r2 + r3;
      break;
    }
    case 'exam': {
      const [r1, r2, r3, r4, r5] = p.R;
      series = r1 + r5;
      group = parallel(r2, r3, r4);
      branchPath = r2;
      break;
    }
  }
  const total = series + group;
  const current = p.V / total;
  const groupVoltage = current * group;
  return {
    total,
    current,
    groupVoltage,
    branchCurrent: groupVoltage / branchPath,
    power: current ** 2 * p.R[0],
  };
}

interface Branch {
  id: string;
  from: string;
  to: string;
  ohms: number;
}

/** Netlist shared by the nodal check and the drawing. Node "s" is the supply side, "0" the return. */
function branches(p: Parameters): Branch[] {
  switch (p.layout) {
    case 'intro': {
      const [r1, r2, r3] = p.R;
      return [
        { id: 'R1', from: 's', to: 'c', ohms: r1 },
        { id: 'R2', from: 'c', to: '0', ohms: r2 },
        { id: 'R3', from: 'c', to: '0', ohms: r3 },
      ];
    }
    case 'core': {
      const [r1, r2, r3, r4] = p.R;
      return [
        { id: 'R1', from: 's', to: 'c', ohms: r1 },
        { id: 'R2', from: 'c', to: 'e', ohms: r2 },
        { id: 'R3', from: 'e', to: '0', ohms: r3 },
        { id: 'R4', from: 'c', to: '0', ohms: r4 },
      ];
    }
    case 'exam': {
      const [r1, r2, r3, r4, r5] = p.R;
      return [
        { id: 'R1', from: 's', to: 'c', ohms: r1 },
        { id: 'R2', from: 'c', to: 'd', ohms: r2 },
        { id: 'R3', from: 'c', to: 'd', ohms: r3 },
        { id: 'R4', from: 'c', to: 'd', ohms: r4 },
        { id: 'R5', from: 'd', to: '0', ohms: r5 },
      ];
    }
  }
}

/** Solve G·v = i for the unknown node voltages by Gaussian elimination with partial pivoting. */
export function nodeVoltages(
  network: readonly Branch[],
  fixed: Readonly<Record<string, number>>,
): Record<string, number> {
  const unknown = [
    ...new Set(network.flatMap(({ from, to }) => [from, to])),
  ].filter((node) => !(node in fixed));
  const index = new Map(unknown.map((node, i) => [node, i]));
  const size = unknown.length;
  const matrix = Array.from({ length: size }, () =>
    Array.from({ length: size + 1 }, () => 0),
  );
  for (const { from, to, ohms } of network) {
    const g = 1 / ohms;
    for (const [here, there] of [
      [from, to],
      [to, from],
    ] as const) {
      const row = index.get(here);
      if (row === undefined) continue;
      const line = matrix[row];
      if (!line) continue;
      line[row] = (line[row] ?? 0) + g;
      const column = index.get(there);
      if (column === undefined)
        line[size] = (line[size] ?? 0) + g * (fixed[there] ?? 0);
      else line[column] = (line[column] ?? 0) - g;
    }
  }
  for (let pivot = 0; pivot < size; pivot++) {
    let best = pivot;
    for (let row = pivot + 1; row < size; row++)
      if (
        Math.abs(matrix[row]?.[pivot] ?? 0) >
        Math.abs(matrix[best]?.[pivot] ?? 0)
      )
        best = row;
    const top = matrix[best];
    const current = matrix[pivot];
    if (!top || !current) throw new Error('Singular network.');
    matrix[pivot] = top;
    matrix[best] = current;
    const lead = top[pivot] ?? 0;
    if (lead === 0) throw new Error('Singular network.');
    for (let row = 0; row < size; row++) {
      const line = matrix[row];
      if (row === pivot || !line) continue;
      const factor = (line[pivot] ?? 0) / lead;
      for (let column = pivot; column <= size; column++)
        line[column] = (line[column] ?? 0) - factor * (top[column] ?? 0);
    }
  }
  return {
    ...fixed,
    ...Object.fromEntries(
      unknown.map((node, i) => {
        const line = matrix[i];
        return [node, (line?.[size] ?? 0) / (line?.[i] ?? 1)];
      }),
    ),
  };
}

/** Nodal analysis of the netlist, independent of the reduction formulas. */
function independentCheck(p: Parameters): Answer {
  const network = branches(p);
  const v = nodeVoltages(network, { s: p.V, '0': 0 });
  const flow = ({ from, to, ohms }: Branch) =>
    ((v[from] ?? 0) - (v[to] ?? 0)) / ohms;
  const find = (id: string) => {
    const branch = network.find((candidate) => candidate.id === id);
    if (!branch) throw new Error(`Missing ${id}.`);
    return branch;
  };
  const current = network
    .filter(({ from }) => from === 's')
    .reduce((sum, branch) => sum + flow(branch), 0);
  const groupEnd = p.layout === 'exam' ? 'd' : '0';
  const r1 = find('R1');
  return {
    total: p.V / current,
    current,
    groupVoltage: (v.c ?? 0) - (v[groupEnd] ?? 0),
    branchCurrent: flow(find('R2')),
    power: flow(r1) ** 2 * r1.ohms,
  };
}

const subscripts = '₀₁₂₃₄₅₆₇₈₉';
const label = (id: string) =>
  id.replace(/\d/gu, (digit) => subscripts[Number(digit)] ?? digit);

function netlist(p: Parameters) {
  const groupEnd = p.layout === 'exam' ? 'd' : '0';
  return {
    terminals: ['a', '0'] as [string, string],
    elements: [
      {
        id: 'E',
        kind: 'battery' as const,
        from: 'a',
        to: '0',
        label: `${String(p.V)} V`,
      },
      { id: 'A', kind: 'ammeter' as const, from: 'a', to: 's', label: 'A' },
      ...branches(p).map(({ id, from, to, ohms }) => ({
        id,
        kind: 'resistor' as const,
        from,
        to,
        label: `${label(id)} ${String(ohms)} Ω`,
      })),
      {
        id: 'V',
        kind: 'voltmeter' as const,
        from: 'c',
        to: groupEnd,
        label: 'V',
      },
    ],
  };
}

const layoutText: Record<Parameters['layout'], string> = {
  intro: 'R₁ is in series with R₂ and R₃, which are in parallel.',
  core: 'R₁ is in series with a parallel group. One branch is R₂ and R₃ in series and the other branch is R₄.',
  exam: 'R₁ and R₅ are in series with a parallel group of R₂, R₃ and R₄.',
};

function mark(p: Parameters, response: unknown) {
  const actual = Answer.partial().safeParse(response).data;
  const expected = solve(p);
  const steps = answerKeys.map((stepId): StepMark => {
    const value = actual?.[stepId];
    const correct =
      value !== undefined && matchesRounded(value, expected[stepId], 3);
    return {
      stepId,
      awarded: Number(correct),
      max: 1,
      outcome: correct ? 'correct' : value === undefined ? 'blank' : 'wrong',
      feedback: [
        correct
          ? 'Correct.'
          : 'Reduce the parallel group first, then use the supply current.',
      ],
    };
  });
  return {
    steps,
    awarded: steps.reduce((total, step) => total + step.awarded, 0),
    max: steps.length,
    durationMs: 0,
  };
}

const resistorCount = { intro: 3, core: 4, exam: 5 } as const;

export const generator = defineGenerator(
  {
    id: 'series-parallel-network',
    generate(rng, difficulty): Parameters {
      const layout =
        difficulty === 'intro'
          ? 'intro'
          : difficulty === 'core'
            ? 'core'
            : 'exam';
      const V = rng.choice([...supplyValues]);
      const pick = () => rng.choice([...resistorValues]);
      const R = Array.from({ length: resistorCount[layout] }, pick);
      return Parameters.parse({ layout, V, R });
    },
    bindings: (p) => ({
      V: p.V,
      ...Object.fromEntries(p.R.map((ohms, i) => [`R${String(i + 1)}`, ohms])),
      layout: layoutText[p.layout],
    }),
    solve,
    independentCheck,
    equal: (a, b) =>
      answerKeys.every(
        (key) => Math.abs(a[key] - b[key]) <= 1e-9 * Math.abs(a[key]),
      ),
    render(p) {
      return {
        stem: `A ${String(p.V)} V battery supplies the network through an ammeter. ${layoutText[p.layout]} Resistances: ${p.R.map((ohms, i) => `R${label(String(i + 1))} = ${String(ohms)} Ω`).join(', ')}. The voltmeter is across the parallel group.`,
        diagram: {
          component: 'electrical/Circuit',
          props: { netlist: netlist(p), title: 'Series–parallel network' },
        },
      };
    },
    mark,
  },
  Parameters,
);
