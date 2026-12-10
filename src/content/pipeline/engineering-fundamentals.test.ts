// @vitest-environment node
import { resolve } from 'node:path';

import { beforeAll, expect, test } from 'vitest';
import { z } from 'zod';

import { readCatalogue } from './catalogue';
import { measureCoverage } from './coverage';
import { readSources } from './source';
import { generator as centroid } from '../../../content/DE4101/generators/composite-centroid';
import { generator as fbd } from '../../../content/DE4101/generators/fbd-build';
import fbdGolden from '../../../content/DE4101/generators/fbd-build.golden.json';
import { generator as network } from '../../../content/DE4101/generators/series-parallel-network';
import { generator as sketch } from '../../../content/DE4101/generators/vt-sketch';
import golden from '../../../content/DE4101/generators/vt-sketch.golden.json';
import { compileExpression } from '../../engine/expr';
import { createGeneratorRegistry } from '../../engine/generators';
import { markItem } from '../../engine/marking';
import { displayAnswer } from '../../engine/templates/answer-display';
import { instantiate } from '../../engine/templates/instantiate';
import { convertQuantity, formatQuantity, parseQuantity } from '../../units';

import type { Issue } from './source';
import type { Response } from '../../engine/marking';
import type {
  ItemInstance,
  RuntimeQuestionTemplate,
} from '../../engine/templates/instantiate';
import type { Quantity } from '../../units';

let catalogue: ReturnType<typeof readCatalogue>;
let coverage: ReturnType<typeof measureCoverage>;
let contentVersion: string;
const gridRegistry = createGeneratorRegistry([sketch, centroid, fbd, network]);
const gridResponse = z.record(z.string(), z.json());

function response(stepId: string, raw: Response['raw']): Response {
  return { stepId, raw, usedHints: 0, revealed: false, ms: 0 };
}

function models(item: ItemInstance) {
  return item.steps.map(({ id, answerSpec: answer, expected }) => {
    switch (answer.type) {
      case 'numeric':
      case 'notation':
        if (expected === null || Array.isArray(expected))
          throw new Error('Missing model.');
        return response(id, displayAnswer(expected, answer));
      case 'choice':
        return response(id, answer.correct[0] ?? null);
      case 'order':
        return response(id, answer.items);
      case 'hotspot':
        return response(
          id,
          answer.targets.map(({ id }) => id),
        );
      case 'self-marked':
        return response(
          id,
          answer.keyPoints.map((_, index) => String(index)),
        );
      case 'match':
        return response(id, Object.fromEntries(answer.pairs));
      case 'blank':
        return response(id, answer.accept[0] ?? null);
      case 'grid-sketch':
        return response(
          id,
          gridResponse.parse(
            gridRegistry
              .get(answer.generator)
              ?.sample(item.seed, item.difficulty)
              .answers().primary,
          ),
        );
      default:
        throw new Error('Unexpected DE4101 answer type.');
    }
  });
}

function present(data: RuntimeQuestionTemplate, seed: number) {
  return instantiate(
    {
      ...data,
      context: {
        contentVersion,
        constants: catalogue.constants?.data ?? {
          values: {},
          tables: {},
        },
        misconceptions: catalogue.misconceptions?.data ?? {},
        ...(data.generator && {
          generator: gridRegistry.get(data.generator),
        }),
      },
    },
    seed,
  );
}

function diagnose(item: ItemInstance) {
  const scope: Record<string, Quantity | string> = {
    ...item.constants,
    ...item.params,
    ...item.derived,
  };
  const model = models(item);
  for (const step of item.steps) {
    const { id, answerSpec: answer, expected, misconceptions } = step;
    let wrong: Response['raw'] = null;
    let mistake: string | undefined;
    if (answer.type === 'choice') {
      const option = answer.options.find(({ misconception }) => misconception);
      wrong = option?.id ?? null;
      mistake = option?.misconception;
    } else if (answer.type === 'blank' && answer.mistake) {
      wrong = answer.mistake.text;
      mistake = answer.mistake.id;
    } else if (answer.type === 'match' && answer.mistake) {
      wrong = { [answer.mistake.left]: answer.mistake.right };
      mistake = answer.mistake.id;
    } else if (
      (answer.type === 'numeric' || answer.type === 'notation') &&
      expected !== null &&
      !Array.isArray(expected)
    ) {
      const modelled = misconceptions[0];
      if (modelled) {
        const quantity = compileExpression(modelled.expr).evaluate(scope);
        if (typeof quantity === 'boolean' || typeof quantity === 'string')
          throw new Error('Invalid modelled quantity.');
        wrong =
          answer.type === 'notation'
            ? displayAnswer(quantity, answer)
            : formatQuantity(quantity, { unit: answer.unit, sigFigs: 8 });
        mistake = modelled.id;
      }
      scope[`$${id}`] = expected;
    }
    if (mistake && wrong !== null) {
      const grade = markItem(
        item,
        model.map((r) => (r.stepId === id ? response(id, wrong) : r)),
        gridRegistry,
      );
      expect(
        grade.steps.find(({ stepId }) => stepId === id),
        item.templateId,
      ).toMatchObject({ awarded: 0, misconceptionId: mistake });
      return;
    }
  }
  // Key-point explanations have no modelled wrong answer; ticking no points must score zero.
  if (item.steps.every(({ answerSpec }) => answerSpec.type === 'self-marked')) {
    const blank = item.steps.map(({ id }) => response(id, []));
    expect(markItem(item, blank, gridRegistry).awarded, item.templateId).toBe(
      0,
    );
    return;
  }
  expect(item.steps[0]?.answerSpec.type, item.templateId).toBe('grid-sketch');
}

beforeAll(async () => {
  const issue: Issue = (source, field, message) => {
    throw new Error(`${source.path} ${field.join('.')}: ${message}`);
  };
  const sources = await readSources(resolve('content'), issue);
  contentVersion = sources.contentVersion;
  catalogue = readCatalogue(sources.sources, false, issue);
  coverage = measureCoverage(catalogue, issue);
});

test('covers the authored LO1–LO6 skills, with worked examples, checkpoints and Quick 5 banks', () => {
  const modules = [...catalogue.modules.values()]
    .map(({ data }) => data)
    .filter(({ id }) => id.startsWith('DE4101.'));
  expect(
    modules.map(({ lessons, checkpoint }) => [
      lessons.length,
      checkpoint.minutes,
      checkpoint.items.length,
      checkpoint.items.reduce((total, { marks }) => total + marks, 0),
    ]),
  ).toEqual([
    [4, 18, 10, 10],
    [5, 15, 6, 8],
    [6, 15, 6, 7],
    [6, 30, 6, 25],
    [4, 20, 4, 14],
    [5, 20, 5, 19],
    [6, 20, 5, 20],
    [6, 30, 7, 32],
    [5, 13, 6, 7],
    [7, 18, 6, 19],
  ]);
  const paper = coverage.find(({ code }) => code === 'DE4101');
  for (const [outcome, count] of [
    [1, 12],
    [2, 8],
    [3, 8],
    [4, 8],
    [5, 8],
    [6, 8],
  ] as const) {
    const skills = paper?.outcomes.find(
      ({ id }) => id === `DE4101.LO${String(outcome)}`,
    )?.skills;
    expect(skills).toHaveLength(count);
    for (const skill of skills ?? []) {
      expect(skill.lessons.length, skill.id).toBeGreaterThan(0);
      expect(skill.templates.length, skill.id).toBeGreaterThanOrEqual(3);
      expect(skill.checkpoints, skill.id).toHaveLength(1);
    }
  }
  for (const { id, lessons } of modules) {
    // Rail examples use electro-mechanical points machines only (decision of 4 Dec 2026), so the
    // fluids module keeps no hydraulic rail items. Its rail share may fall below 15%.
    // The P1-29.2 brief also exempts the NZ electricity system: there is no
    // natural points-machine mechanism in this module.
    // The P1-29.3 brief permits M10 below the floor. Free rod expansion fits the
    // module, while adding rail contexts to mixtures, glazing or humidity does not.
    const railFloor = ['DE4101.m07', 'DE4101.m09', 'DE4101.m10'].includes(id)
      ? 0
      : 0.15;
    const templates = [...catalogue.templates.values()]
      .map(({ data }) => data)
      .filter((data) => data.id.startsWith(`${id}.t.`));
    expect(
      templates.filter(({ quick }) => quick).length,
    ).toBeGreaterThanOrEqual(5);
    const rail = templates.filter(({ contexts }) => contexts?.includes('rail'));
    expect(rail.length / templates.length).toBeGreaterThanOrEqual(railFloor);
    expect(rail.length / templates.length).toBeLessThanOrEqual(0.2);
    const cards = [...catalogue.cards.values()]
      .flatMap(({ data }) => data)
      .filter((card) => card.id.startsWith(`${id}.c.`));
    const practiceCards = cards.filter((card) => card.kind === 'template');
    const railCards = practiceCards.filter((card) =>
      rail.some((template) => template.id === card.template),
    );
    expect(railCards.length / practiceCards.length).toBeGreaterThanOrEqual(
      railFloor,
    );
    expect(railCards.length / practiceCards.length).toBeLessThanOrEqual(0.2);
    expect(railCards.length / cards.length).toBeGreaterThanOrEqual(railFloor);
    expect(
      rail.every(
        ({ stem }) =>
          stem.includes('electro-mechanical points machine') &&
          stem.includes('assumed for this problem'),
      ),
    ).toBe(true);
    for (const { id: lessonId } of lessons) {
      expect(catalogue.lessons.get(lessonId)?.source.text).toContain(
        '<WorkedExample',
      );
    }
  }
});

test('keeps hints specific to a small set of related questions', () => {
  const owners = new Map<string, Set<string>>();
  for (const { data } of catalogue.templates.values()) {
    if (!data.id.startsWith('DE4101.')) continue;
    for (const { hint } of data.steps)
      for (const rung of hint) {
        const text = typeof rung === 'string' ? rung : rung.text;
        const ids = owners.get(text) ?? new Set<string>();
        ids.add(data.id);
        owners.set(text, ids);
      }
  }
  for (const [hint, templates] of owners) {
    expect(templates.size, hint).toBeLessThanOrEqual(3);
  }
});

test('awards full marks for models and detects a specific wrong answer in every declarative drill', () => {
  for (const { data } of catalogue.templates.values()) {
    if (!data.id.startsWith('DE4101.')) continue;
    const item = present(data, 2026);
    const grade = markItem(item, models(item), gridRegistry);
    expect(grade.awarded, item.templateId).toBe(grade.max);
    expect(markItem(item, [], gridRegistry).awarded, item.templateId).toBe(0);
    diagnose(item);
  }
});

test('carries a signed momentum error while losing the momentum mark', () => {
  const data = catalogue.templates.get(
    'DE4101.m03.t.collision-head-on-coalesce',
  )?.data;
  if (!data) throw new Error('Missing collision template.');
  const item = present(data, 120);
  const wrongMomentum = compileExpression('massA*uA+massB*speedB').evaluate(
    item.params,
  );
  if (typeof wrongMomentum !== 'object')
    throw new Error('Missing wrong momentum.');
  const wrongVelocity = compileExpression(
    '(massA*uA+massB*speedB)/(massA+massB)',
  ).evaluate(item.params);
  if (typeof wrongVelocity !== 'object')
    throw new Error('Missing consequential velocity.');
  const grade = markItem(item, [
    response(
      'mom',
      formatQuantity(wrongMomentum, { unit: 'kg·m/s', sigFigs: 8 }),
    ),
    response(
      'common',
      formatQuantity(wrongVelocity, { unit: 'm/s', sigFigs: 8 }),
    ),
  ]);
  expect(grade.steps.map(({ outcome }) => outcome)).toEqual([
    'misconception',
    'follow-through',
  ]);
  expect(grade.awarded).toBe(2);
});

test('checks transmission heating by sending-end minus receiving-end power', () => {
  const data = catalogue.templates.get('DE4101.m09.t.transmission-loss')?.data;
  if (!data) throw new Error('Missing transmission template.');
  for (const seed of [1, 17, 98, 236, 500]) {
    const item = present(data, seed);
    const { power, low, resistance, factor } = item.params;
    if (
      typeof power !== 'object' ||
      typeof low !== 'object' ||
      typeof resistance !== 'object' ||
      typeof factor !== 'number'
    )
      throw new Error('Missing line model.');
    const delivered = power.toNumber('W');
    const lowerVoltage = low.toNumber('V');
    const heatLoss = (voltage: number) => {
      const current = delivered / voltage;
      return (
        (voltage + resistance.toNumber('ohm') * current) * current - delivered
      );
    };
    const lower = heatLoss(lowerVoltage);
    const upper = heatLoss(lowerVoltage * factor);
    expect(
      markItem(item, [
        response('lower', `${String(lower / 1000)} kW`),
        response('upper', `${String(upper / 1000)} kW`),
        response('fraction', String(upper / lower)),
      ]),
    ).toMatchObject({ awarded: 3, max: 3 });
  }
});

test('scores grid order and MEN explanations against their intended criteria', () => {
  const order = catalogue.templates.get('DE4101.m09.t.grid-order')?.data;
  const men = catalogue.templates.get('DE4101.m09.t.men-explain')?.data;
  if (!order || !men) throw new Error('Missing grid or MEN template.');
  const sequence = present(order, 5);
  expect(
    markItem(sequence, [
      response('route', [
        'Generation',
        'Distribution',
        'Transmission',
        'Consumer',
      ]),
    ]).steps[0],
  ).toMatchObject({ awarded: 0, outcome: 'wrong' });

  const explanation = present(men, 5);
  expect(
    markItem(explanation, [response('explain', ['0', '1'])]),
  ).toMatchObject({ awarded: 1, max: 2 });
});

test('awards consequential credit at each authored numeric dependency', () => {
  for (const { data } of catalogue.templates.values()) {
    if (!data.id.startsWith('DE4101.') || data.steps.length < 2) continue;
    const item = present(data, 2026);
    const original = models(item);
    const scope: Record<string, Quantity | string> = {
      ...item.constants,
      ...item.params,
      ...item.derived,
    };
    for (const { id, answerSpec, expected, followThrough } of item.steps) {
      if (
        answerSpec.type !== 'numeric' ||
        expected === null ||
        Array.isArray(expected)
      )
        continue;
      scope[`$${id}`] = expected;
      if (!followThrough.length) continue;
      const altered = { ...scope };
      const responses = original.map((model) => {
        if (
          !followThrough.includes(model.stepId) ||
          typeof model.raw !== 'string'
        )
          return model;
        const quantity = parseQuantity(model.raw);
        const dependency = item.steps.find(
          (step) => step.id === model.stepId,
        )?.answerSpec;
        if (dependency?.type !== 'numeric')
          throw new Error('Missing dependency unit.');
        const converted = convertQuantity(quantity, dependency.unit);
        const magnitude =
          typeof converted === 'number' ? converted : converted.toNumber();
        const factor =
          model.stepId === 'totalX'
            ? -1.15
            : 1.15 + 0.12 * followThrough.indexOf(model.stepId);
        const raw = `${String(magnitude === 0 ? 2 : factor * magnitude)} ${dependency.unit}`;
        altered[`$${model.stepId}`] = parseQuantity(raw);
        return response(model.stepId, raw);
      });
      const consequential = compileExpression(answerSpec.expr).evaluate(
        altered,
      );
      if (
        typeof consequential === 'boolean' ||
        typeof consequential === 'string'
      )
        throw new Error('Invalid follow-through solution.');
      const result = formatQuantity(consequential, {
        unit: answerSpec.unit,
        sigFigs: 8,
      });
      const grade = markItem(
        item,
        responses.map((r) => (r.stepId === id ? response(id, result) : r)),
      );
      expect(
        grade.steps.find(({ stepId }) => stepId === id)?.outcome,
        `${item.templateId} ${id}`,
      ).toBe('follow-through');
    }
  }
});

test('marks sketch phases, accepts equivalent strokes and diagnoses a zero-velocity trace', () => {
  const first = golden[0];
  const second = golden[1];
  if (!first || !second) throw new Error('Missing graph fixtures.');
  const question = sketch.fromFixture(first.params);
  const { segments } = first.expected;
  expect(question.mark({ segments: segments.slice(0, 2) }).awarded).toBe(1);
  expect(
    question.mark({
      segments: [
        {
          from: { column: 0, row: 0 },
          to: { column: 9, row: 0 },
          line: 'visible',
        },
      ],
    }).steps[0],
  ).toMatchObject({ awarded: 0, misconceptionId: 'vt-zero-plateau' });
  const [rise, cruise, fall] = second.expected.segments;
  if (!rise || !cruise || !fall) throw new Error('Missing graph segment.');
  const midpoint = { column: 2, row: 4 };
  const split = [
    { ...rise, from: midpoint, to: rise.from },
    { ...rise, from: midpoint },
    cruise,
    fall,
  ];
  const other = sketch.fromFixture(second.params);
  expect(other.mark({ segments: split }).awarded).toBe(2);
  const extra = { ...rise, to: { column: 0, row: 4 } };
  expect(other.mark({ segments: [...split, extra] }).awarded).toBe(1.5);
  expect(other.mark({ segments: [extra] }).steps[0]?.outcome).toBe('wrong');
  expect(other.mark({ segments: [] }).steps[0]?.outcome).toBe('blank');
  expect(other.mark({ segments: [{ ...rise, line: 'hidden' }] }).awarded).toBe(
    0,
  );
});

test('records the sketch misconception through the ordinary item marker', () => {
  const data = catalogue.templates.get('DE4101.m02.t.vt-sketch')?.data;
  if (!data) throw new Error('Missing sketch template.');
  const item = present(data, 2026);
  const raw = {
    segments: [
      {
        from: { column: 0, row: 0 },
        to: { column: 2, row: 0 },
        line: 'visible',
      },
    ],
  };
  expect(
    markItem(item, [response('trace', raw)], gridRegistry).steps[0],
  ).toMatchObject({
    outcome: 'misconception',
    misconceptionId: 'vt-zero-plateau',
    awarded: 0,
  });
});

test('marks each resultant quadrant and diagnoses an opposite ray', () => {
  const data = catalogue.templates.get(
    'DE4101.m04.t.three-force-resultant',
  )?.data;
  if (!data) throw new Error('Missing resultant template.');
  const quadrants = new Set<number>();
  for (let seed = 1; seed <= 40; seed++) {
    const item = present(data, seed);
    const model = models(item);
    const angle = model[3]?.raw;
    const x = item.derived.totalX;
    const y = item.derived.totalY;
    if (typeof angle !== 'string' || x === undefined || y === undefined)
      throw new Error('Missing resultant components.');
    const degrees = Number.parseFloat(angle);
    const quadrant = Math.floor(degrees / 90) + 1;
    const positiveX = quadrant === 1 || quadrant === 4;
    const positiveY = quadrant <= 2;
    expect(Math.sign(typeof x === 'number' ? x : x.value)).toBe(
      positiveX ? 1 : -1,
    );
    expect(Math.sign(typeof y === 'number' ? y : y.value)).toBe(
      positiveY ? 1 : -1,
    );
    quadrants.add(quadrant);
    const exact = convertQuantity(item.derived.direction ?? 0, 'deg');
    const unrounded = typeof exact === 'number' ? exact : exact.toNumber();
    const wrong = model.map((entry) =>
      entry.stepId === 'direction'
        ? response('direction', `${String((unrounded + 180) % 360)} deg`)
        : entry,
    );
    expect(markItem(item, model).steps[3]?.outcome).toBe('correct');
    expect(markItem(item, wrong).steps[3]).toMatchObject({
      awarded: 0,
      misconceptionId: 'wrong-direction',
    });
  }
  expect([...quadrants].sort()).toEqual([1, 2, 3, 4]);
});

test('a free-body sketch accepts shorter arrows, gives partial credit and diagnoses reversed pull', () => {
  const fixture = fbdGolden[0];
  if (!fixture) throw new Error('Missing free-body fixture.');
  const item = fbd.fromFixture(fixture.params);
  const [first, second, third] = fixture.expected.segments;
  if (!first || !second || !third) throw new Error('Missing direction.');
  expect(
    item.mark({
      segments: [{ ...first, to: { column: 4, row: 3 } }, second, third],
    }).awarded,
  ).toBe(3);
  expect(item.mark({ segments: [first, third] }).awarded).toBe(2);
  expect(
    item.mark({ segments: [{ ...first, from: first.to, to: first.from }] })
      .steps[0],
  ).toMatchObject({
    outcome: 'misconception',
    misconceptionId: 'fbd-inward-arrows',
    awarded: 0,
  });
  expect(
    item.mark({ segments: [{ ...first, from: { column: 0, row: 0 } }] })
      .steps[0]?.outcome,
  ).toBe('wrong');
  expect(item.mark({ segments: [] }).steps[0]?.outcome).toBe('blank');
  const extra = Array.from({ length: 13 }, (_, index) => ({
    from: { column: index % 7, row: 0 },
    to: { column: (index + 1) % 7, row: 1 + Math.floor(index / 7) },
    line: 'visible',
  }));
  expect(item.mark({ segments: extra }).steps[0]).toMatchObject({
    awarded: 0,
    outcome: 'wrong',
  });
});

test('verifies the beam against the moment sum about each support', () => {
  const data = catalogue.templates.get('DE4101.m04.t.beam-reactions')?.data;
  if (!data) throw new Error('Missing beam template.');
  const figure = z.object({
    model: z.object({
      length: z.number(),
      points: z.array(z.object({ at: z.number(), force: z.number() })),
      distributed: z.array(
        z.object({ from: z.number(), to: z.number(), rate: z.number() }),
      ),
      selfWeight: z.number(),
    }),
  });
  for (const seed of [1, 17, 98, 236, 500]) {
    const item = present(data, seed);
    const {
      model: { length, points, distributed, selfWeight },
    } = figure.parse(item.diagramProps);
    const [point] = points;
    if (!point) throw new Error('Missing point load.');
    const strips = [...distributed, { from: 0, to: length, rate: selfWeight }];
    for (const [id, support] of [
      ['reactionB', 0],
      ['reactionA', length],
    ] as const) {
      const reaction = item.derived[id];
      if (typeof reaction !== 'object') throw new Error('Missing reaction.');
      const lever = (at: number) => Math.abs(at - support);
      const moment =
        point.force * lever(point.at) +
        strips.reduce(
          (sum, { from, to, rate }) =>
            sum + rate * (to - from) * lever((from + to) / 2),
          0,
        );
      expect(reaction.toNumber('kN') * length).toBeCloseTo(moment, 10);
    }
  }
});

test('shows the measured hydrostatic heads and directions for five seeds', () => {
  const pressure = z.object({
    pressure: z.number(),
    reference: z.number().optional(),
    density: z.number(),
    leftLiquid: z.object({ depth: z.number(), density: z.number() }).optional(),
  });
  const gauge = z.object({ model: pressure });
  const barometer = z.object({ atmosphere: z.number(), density: z.number() });
  for (const seed of [1, 17, 98, 236, 500]) {
    for (const [slug, direction] of [
      ['manometer-gas-bulb', 1],
      ['manometer-under-pressure', -1],
      ['bulb-thermometer-apparatus', 1],
      ['u-tube-two-fluid', 1],
      ['differential-manometer', 1],
    ] as const) {
      const template = catalogue.templates.get('DE4101.m07.t.' + slug)?.data;
      if (!template) throw new Error('Missing measurement template: ' + slug);
      const item = present(template, seed);
      const { model } = gauge.parse(item.diagramProps);
      const right = model.reference ?? 101_300;
      const oil =
        (model.leftLiquid?.depth ?? 0) *
        (model.leftLiquid?.density ?? 0) *
        9.81;
      const value = item.params.head;
      if (typeof value !== 'object') throw new Error('Expected a length.');
      const head = value.toNumber('m');
      expect(
        (model.pressure - right + oil) / (model.density * 9.81),
        slug,
      ).toBeCloseTo(direction * head, 12);
    }
    const template = catalogue.templates.get(
      'DE4101.m07.t.mercury-barometer',
    )?.data;
    if (!template) throw new Error('Missing mercury barometer template.');
    const item = present(template, seed);
    const { atmosphere, density } = barometer.parse(item.diagramProps);
    const head = item.params.head;
    if (typeof head !== 'object') throw new Error('Expected a barometer head.');
    expect(atmosphere / (density * 9.81)).toBeCloseTo(head.toNumber('m'), 12);
  }
});

test('verifies the ice-mixture equilibrium by bisecting the heat balance', () => {
  const data = catalogue.templates.get(
    'DE4101.m10.t.ice-in-water-equilibrium',
  )?.data;
  if (!data) throw new Error('Missing ice-mixture template.');
  for (let seed = 0; seed < 500; seed++) {
    const item = present(data, seed);
    const { warm, ice, initialWater, initialIce } = item.params;
    if (
      typeof warm !== 'object' ||
      typeof ice !== 'object' ||
      typeof initialWater !== 'number' ||
      typeof initialIce !== 'number'
    )
      throw new Error('Missing mixture data.');
    const warmKg = warm.toNumber('kg');
    const iceKg = ice.toNumber('kg');
    const balance = (temperature: number) =>
      warmKg * 4181 * (initialWater - temperature) -
      iceKg * (2110 * (0 - initialIce) + 334_000 + 4181 * temperature);
    let lower = 0;
    let upper = initialWater;
    expect(balance(lower)).toBeGreaterThan(0);
    expect(balance(upper)).toBeLessThan(0);
    for (let iteration = 0; iteration < 45; iteration++) {
      const trial = (lower + upper) / 2;
      if (balance(trial) > 0) lower = trial;
      else upper = trial;
    }
    const model = item.steps[1]?.expected;
    if (!model || typeof model !== 'object' || Array.isArray(model))
      throw new Error('Missing modelled equilibrium.');
    expect(model.toNumber('degC')).toBeCloseTo((lower + upper) / 2, 10);
  }
});

test('matches humidity lookup values to the shared water data and psychrometer calculation', () => {
  const tables = catalogue.constants?.data.tables;
  if (!tables) throw new Error('Missing constants.');
  for (const id of ['relative-humidity', 'dew-point']) {
    const table = catalogue.templates.get(`DE4101.m10.t.${id}`)?.data.table;
    expect(table?.rows).toHaveLength(6);
    for (const { label, cells } of table?.rows ?? []) {
      const value = cells[0];
      if (typeof value !== 'string') continue;
      const recorded = tables.waterSaturationPressure?.rows.find(
        ({ temperature }) => `${String(temperature)} °C` === label,
      );
      expect(recorded?.pressure).toBe(Number(value));
    }
  }
  const rows = tables.ventilatedPsychrometer?.rows ?? [];
  expect(rows).toHaveLength(3);
  for (const row of rows) {
    const wetPressure = tables.waterSaturationPressure?.rows.find(
      ({ temperature }) => temperature === row.wetBulb,
    )?.pressure;
    if (typeof wetPressure !== 'number' || typeof row.depression !== 'number')
      throw new Error('Missing reference pressure or temperature change.');
    const vapourPressure = wetPressure - 0.000662 * 101.3 * row.depression;
    expect(row.pressure).toBe(wetPressure);
    expect(row.rh).toBe(Math.round((100 * vapourPressure) / 4.247));
  }
});

test('requires the converted reading in the requested scale', () => {
  for (const [id, stepId, given, unit] of [
    ['temp-convert', 'kelvin', 'celsius', '°C'],
    ['kelvin-to-celsius', 'celsius', 'absolute', 'K'],
  ] as const) {
    const data = catalogue.templates.get(`DE4101.m10.t.${id}`)?.data;
    if (!data) throw new Error('Missing conversion template.');
    const item = present(data, 2026);
    const quantity = item.params[given];
    if (quantity === undefined || typeof quantity === 'string')
      throw new Error('Missing given temperature.');
    const reading =
      typeof quantity === 'number' ? quantity : quantity.toNumber(unit);
    expect(
      markItem(item, [response(stepId, `${String(reading)} ${unit}`)]).awarded,
    ).toBe(0);
    expect(markItem(item, models(item)).awarded).toBe(1);
  }
});
