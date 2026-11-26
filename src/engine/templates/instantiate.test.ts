import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { instantiate, prepareTemplate } from './instantiate';
import { Constants, QuestionTemplate, Step } from '../../content/schema/index';
import {
  convertQuantity,
  formatQuantity,
  formatQuantityParts,
  parseQuantity,
} from '../../units/index';
import { seedFrom } from '../random';

import type { TemplateContext } from './instantiate';
import type { ParamSpec } from '../../content/schema/index';

const sampleRoot = 'content/_sample';
const read = (file: string): unknown =>
  JSON.parse(readFileSync(`${sampleRoot}/${file}`, 'utf8'));

const context: TemplateContext = {
  contentVersion: 'sample-fixture',
  constants: Constants.parse(read('_shared/constants.json')),
};
const sample = (name: string) => ({
  ...QuestionTemplate.parse(
    read(`DE0000/modules/m01-motion/templates/${name}.json`),
  ),
  context,
});
const motion = sample('speed-and-distance');
const concept = sample('speed-concept');
const notation = sample('acceleration-notation');

describe('instantiate', () => {
  it('snapshots twenty instances from all three sample templates', () => {
    const templates = [motion, concept, notation];
    const generate = () =>
      Array.from({ length: 20 }, (_, index) => {
        const item = instantiate(
          templates[index % templates.length] ?? motion,
          index + 1,
        );
        return {
          ...item,
          params: Object.fromEntries(
            Object.entries(item.params).map(([key, value]) => [
              key,
              typeof value === 'string'
                ? value
                : formatQuantity(value, { sigFigs: 8 }),
            ]),
          ),
          derived: Object.fromEntries(
            Object.entries(item.derived).map(([key, value]) => [
              key,
              formatQuantity(value, { sigFigs: 8 }),
            ]),
          ),
          steps: item.steps.map(({ expected, ...step }) => ({
            ...step,
            expected:
              typeof expected === 'number' ||
              (expected !== null && !Array.isArray(expected))
                ? formatQuantity(expected, { sigFigs: 8 })
                : expected,
          })),
        };
      });
    const instances = generate();
    expect(generate()).toEqual(instances);
    expect(instances).toMatchSnapshot();
  });

  it('shares the full-precision sample between text, diagram and expected answers', () => {
    const item = instantiate(
      {
        ...motion,
        derived: {
          distance: '(start_speed + speed) * t / 2',
          speed: 'start_speed + a*t',
        },
        constraints: ['speed <= unit(12, "m/s")'],
        stem: 'The {{start}} starts at {{start_speed|km/h|4sf}} and travels {{distance|mm}}.',
        diagram: {
          component: 'TestDiagram',
          props: {
            distance: 'distance to cm',
            label: 'start',
            visible: 'speed > start_speed',
          },
        },
        steps: [
          {
            ...motion.steps[0],
            id: 'speed',
            marks: 1,
            hint: [],
            misconceptions: [],
            followThrough: [],
            workedSolution: 'Use the given values.',
            prompt: String.raw`The mean speed is $\frac{d}{t}$. Find the final speed after {{t|s}}.`,
            answer: {
              type: 'numeric',
              expr: 'speed',
              check: 'sqrt(start_speed^2 + 2*a*distance)',
              unit: 'm/s',
              tolerance: { rel: 0.01 },
              unitPenalty: 0.5,
            },
          },
        ],
      },
      11,
    );

    const { params, derived, steps } = item;
    const displayedSpeed =
      Number(String(item.stemHtml.match(/starts at ([\d.]+) km\/h/u)?.[1])) /
      3.6;
    const distance = /travels ([\d\u2009]+ mm)/u.exec(item.stemHtml)?.[1] ?? '';
    const { start_speed: startSpeed, t: time, a: acceleration } = params;
    const displayedDistance = convertQuantity(parseQuantity(distance), 'm');
    if (
      typeof startSpeed !== 'object' ||
      typeof time !== 'object' ||
      typeof acceleration !== 'object' ||
      typeof displayedDistance !== 'object' ||
      typeof derived.distance !== 'object'
    )
      throw new Error('Missing sample quantities.');
    const expectedSpeed =
      startSpeed.toNumber('m/s') +
      acceleration.toNumber('m/s^2') * time.toNumber('s');
    const expectedDistance =
      ((startSpeed.toNumber('m/s') + expectedSpeed) * time.toNumber('s')) / 2;
    expect(displayedSpeed).toBeCloseTo(startSpeed.toNumber('m/s'), 12);
    expect(derived.speed).toEqual(steps[0]?.expected);
    expect(
      formatQuantityParts(derived.speed ?? NaN, { unit: 'm/s' }).magnitude,
    ).toBe(String(expectedSpeed));
    expect(displayedDistance.toNumber('m')).toBeCloseTo(expectedDistance, 12);
    expect(derived.distance.toNumber('m')).toBeCloseTo(expectedDistance, 12);
    expect(item.diagramProps).toEqual({
      distance: expectedDistance * 100,
      label: params.start,
      visible: true,
    });

    const fragment = document
      .createRange()
      .createContextualFragment(steps[0]?.promptHtml ?? '');
    const math = fragment.querySelector('math');
    expect(math?.namespaceURI).toBe('http://www.w3.org/1998/Math/MathML');
    expect(math?.querySelector('mfrac')?.children[0]?.textContent).toBe('d');
    expect(math?.querySelector('mfrac')?.children[1]?.textContent).toBe('t');
    expect(
      fragment.querySelector('.katex-html')?.getAttribute('aria-hidden'),
    ).toBe('true');
  });

  it('preserves earlier-step bindings and reserves the correct answer for the marker', () => {
    const item = instantiate(motion, 11);
    expect(item.steps[0]?.expected).toEqual(item.derived.v);
    expect(item.steps[1]?.expected).toEqual(item.derived.s);
    expect(item.steps[1]?.answerSpec).toBe(motion.steps[1]?.answer);
    expect(item).not.toHaveProperty('diagramProps');
  });

  it('evaluates the 200th draw and reports the constraint rejecting the 201st case', () => {
    const rng = seedFrom(concept.id, 81);
    const draws = Array.from({ length: 201 }, () => rng.range(1, 1e9, 1));
    const x: ParamSpec = { kind: 'range', min: 1, max: 1e9, step: 1 };
    const template = {
      ...concept,
      params: { x },
      stem: 'Value {{x}}',
    };
    const constraint = (index: number) => `x == ${String(draws[index])}`;
    expect(
      instantiate({ ...template, constraints: ['true', constraint(199)] }, 81)
        .params.x,
    ).toBe(draws[199]);
    expect(() =>
      instantiate({ ...template, constraints: ['true', constraint(200)] }, 81),
    ).toThrow(
      `Constraints did not accept any sample in 200 tries. Rejected by "${constraint(200)}".`,
    );
    expect(() =>
      instantiate({ ...template, constraints: ['false'] }, 81),
    ).toThrow(`${concept.id} seed 81`);
  });

  it('applies the decimal grid, table bindings and constraints to hand-authored inputs', () => {
    const create = prepareTemplate({
      ...concept,
      context: {
        ...context,
        constants: {
          values: {},
          tables: {
            trial: {
              units: { distance: 'm' },
              rows: [{ id: 'short', distance: 2 }],
              source: 'Fixture',
            },
          },
        },
      },
      params: {
        vehicle: { kind: 'choice', values: ['trolley'] },
        row: { kind: 'table', table: 'trial', keyColumn: 'id' },
        t: { kind: 'range', min: 0.1, max: 0.4, step: 0.1, unit: 's' },
      },
      stem: '{{vehicle}} went {{row_distance|m}} in {{t|s}}.',
      constraints: ['t < unit(0.4, "s")'],
    }).fromFixture;
    const input = { vehicle: 'trolley', row: 'short', t: 0.3 };
    expect(create(input).stemHtml).toBe('trolley went 2 m in 0.3 s.');
    expect(() => create({ ...input, t: 0.35 })).toThrow(
      'outside its authored domain',
    );
    expect(() => create({ ...input, t: 0.4 })).toThrow(
      'Golden parameters violate constraint',
    );
    expect(() => create({ ...input, t: 0.5 })).toThrow(
      'outside its authored domain',
    );
    expect(() => create({ ...input, t: '0.3' })).toThrow(
      'outside its authored domain',
    );
    expect(() => create({ ...input, row: 'long' })).toThrow(
      'Golden parameter "row"',
    );
    expect(() => create({ ...input, vehicle: 'tram' })).toThrow(
      'Golden parameter "vehicle"',
    );
    expect(() => create({ ...input, row_distance: 5 })).toThrow(
      'Unknown golden parameter "row_distance"',
    );
  });

  it('uses an earlier constraint to guard a later calculation', () => {
    const rng = seedFrom(concept.id, 81);
    const invalid = rng.range(1, 1e9, 1);
    const next = rng.range(1, 1e9, 1);
    const item = instantiate(
      {
        ...concept,
        params: { x: { kind: 'range', min: 1, max: 1e9, step: 1 } },
        derived: {
          reciprocal: '1 / denominator',
          denominator: `x - ${String(invalid)}`,
        },
        constraints: ['denominator != 0', 'abs(reciprocal) <= 1'],
        stem: 'Value {{x}}',
      },
      81,
    );
    expect(item.params.x).toBe(next);
    expect(item.derived.reciprocal).toBe(1 / (next - invalid));
  });

  it.each([
    [{ derived: { x: 'y', y: 'x' } }, /Cyclic derived expressions/u],
    [{ derived: { x: '"text"' } }, /finite numeric quantity/u],
    [{ derived: { x: '1/0' } }, /finite numeric quantity/u],
    [{ constraints: ['2'] }, /Constraint must evaluate to a boolean/u],
    [
      { diagram: { component: 'Test', props: { x: '1/0' } } },
      /finite numeric quantity/u,
    ],
    [
      {
        params: { vehicle: { kind: 'choice', values: ['trolley'], unit: 'm' } },
      },
      /text choice cannot have a unit/u,
    ],
    [
      { params: { pi: { kind: 'choice', values: [1] } } },
      /already bound expression name/u,
    ],
    [
      {
        params: {
          vehicle: { kind: 'table', table: 'missing', keyColumn: 'label' },
        },
      },
      /Unknown constant table/u,
    ],
  ])('reports invalid template inputs %j', (overrides, diagnostic) => {
    const input = QuestionTemplate.parse({
      ...QuestionTemplate.parse(
        read('DE0000/modules/m01-motion/templates/speed-concept.json'),
      ),
      ...overrides,
    });
    expect(() => instantiate(input, 1)).toThrow(diagnostic);
  });

  it('evaluates fixed constants and supports independent, unbound templates', () => {
    const item = instantiate(
      {
        ...concept,
        derived: { gravity: 'g' },
        stem: '$g = {{gravity|m/s^2}}$.',
      },
      0,
    );
    expect(formatQuantity(item.derived.gravity ?? NaN)).toBe('9.81 m/s²');
    const standalone = QuestionTemplate.parse(
      read('DE0000/modules/m01-motion/templates/speed-concept.json'),
    );
    expect(instantiate(standalone, 0).contentVersion).toBe('revision:1');
  });

  it('keeps displayed rounding out of calculations and passes bare diagram values through', () => {
    const item = instantiate(
      {
        ...concept,
        params: { R: { kind: 'choice', values: [9.995], unit: 'Ω' } },
        stem: 'Two resistors in series each have {{R|Ω|3sf}} resistance.',
        diagram: {
          component: 'TestDiagram',
          props: { count: '2', resistance: 'R' },
        },
        steps: [
          Step.parse({
            id: 'total',
            prompt: 'Find the total resistance.',
            marks: 1,
            answer: { type: 'numeric', expr: '2*R', check: 'R+R', unit: 'Ω' },
            workedSolution: 'The series resistances add.',
          }),
        ],
      },
      8,
    );
    expect(item.stemHtml).toContain('10.0 Ω');
    expect(item.diagramProps).toEqual({ count: 2, resistance: 9.995 });
    const expected = item.steps[0]?.expected;
    if (
      typeof expected !== 'object' ||
      expected === null ||
      Array.isArray(expected)
    )
      throw new Error('Expected a resistance quantity.');
    expect(expected.toNumber('ohm')).toBe(19.99);
  });

  it.each([
    [{ type: 'blank', accept: ['metre', 'metres'] }, ['metre', 'metres']],
    [{ type: 'order', items: ['first', 'second'] }, ['first', 'second']],
    [
      {
        type: 'match',
        pairs: [
          ['length', 'm'],
          ['time', 's'],
        ],
      },
      [
        ['length', 'm'],
        ['time', 's'],
      ],
    ],
    [
      {
        type: 'hotspot',
        diagram: 'TestDiagram',
        targets: [{ id: 'origin', label: 'Origin' }],
      },
      ['origin'],
    ],
    [{ type: 'grid-sketch', generator: 'test-sketch' }, null],
    [
      {
        type: 'self-marked',
        modelAnswer: 'A metre measures length.',
        keyPoints: [{ text: 'Identifies length.', marks: 1 }],
      },
      null,
    ],
  ])('preserves authored answer data for %j', (answer, expected) => {
    const step = Step.parse({
      id: 'item',
      prompt: 'Complete the item.',
      marks: 1,
      workedSolution: 'Review the answer.',
      answer,
    });
    expect(
      instantiate({ ...concept, steps: [step] }, 1).steps[0]?.expected,
    ).toEqual(expected);
  });

  it.each([
    ['missing', /unique "missing" key/u],
    ['duplicate', /unique "duplicate" key/u],
    ['label', /needs a numeric "value" column/u],
  ])(
    'reports invalid row data for the %s key column',
    (keyColumn, diagnostic) => {
      const rows =
        keyColumn === 'label'
          ? [{ label: 'one', value: 'missing' }]
          : [
              { duplicate: 1, value: 1 },
              { duplicate: 1, value: 2 },
            ];
      const constants = {
        values: {},
        tables: { trial: { units: { value: 'm' }, rows, source: 'Fixture' } },
      };
      expect(() =>
        instantiate(
          {
            ...concept,
            context: { ...context, constants },
            params: { row: { kind: 'table', table: 'trial', keyColumn } },
          },
          1,
        ),
      ).toThrow(diagnostic);
    },
  );
});
