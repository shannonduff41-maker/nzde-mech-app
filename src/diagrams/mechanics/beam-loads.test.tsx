import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { BeamLoads } from './beam-loads';
import constantsFile from '../../../content/_shared/constants.json';
import goldenFile from '../../../test/fixtures/beam-reactions/beam-reactions.golden.json';
import templateFile from '../../../test/fixtures/beam-reactions/beam-reactions.json';
import { checkTemplate } from '../../content/pipeline/templates';
import { Constants, QuestionTemplate } from '../../content/schema';
import { beamReactions } from '../../engine/beam';
import { compileExpression } from '../../engine/expr';
import {
  instantiate,
  numericQuantity,
  parseUnit,
  prepareTemplate,
} from '../../engine/templates/instantiate';
import { parseQuantity } from '../../units';
import { valueText } from '../drawing';

import type { BeamModel } from '../../engine/beam';
import type {
  Expected,
  ItemInstance,
} from '../../engine/templates/instantiate';

const template = QuestionTemplate.parse(templateFile);
const constants = Constants.parse(constantsFile);
const goldens = z
  .array(
    z.object({
      params: z.record(z.string(), z.number()),
      expected: z.record(z.string(), z.number()),
    }),
  )
  .min(3)
  .parse(goldenFile);
const source = {
  path: 'beam-reactions.json',
  text: JSON.stringify(templateFile),
  line: () => 1,
};

function asNumber(value: Expected | string | undefined, unit: string) {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && !Array.isArray(value))
    return value.toNumber(unit);
  throw new Error(`Expected numeric quantity in ${unit}.`);
}

function modelFrom({ params }: ItemInstance): BeamModel {
  const length = asNumber(params.span, 'm');
  return {
    length,
    points: [
      {
        at: asNumber(params.point_x, 'm'),
        force: asNumber(params.force, 'kN'),
      },
    ],
    distributed: [
      { from: 1, to: length - 1, rate: asNumber(params.wide, 'kN/m') },
      { from: length / 2, to: length, rate: asNumber(params.right, 'kN/m') },
    ],
    selfWeight: asNumber(params.weight, 'kN/m'),
  };
}

describe('interactive reactions use the same model as the beam-reactions template', () => {
  it('independently verifies both template solutions for 500 seeds', () => {
    const issues: string[] = [];
    checkTemplate(
      { source, data: template },
      constants,
      'test',
      (_source, _field, message) => issues.push(message),
    );
    expect(issues).toEqual([]);
  });

  for (const [index, { params, expected }] of goldens.entries()) {
    it(`matches the hand-calculated golden case ${String(index + 1)}`, () => {
      const fixed = QuestionTemplate.parse({
        ...template,
        params: Object.fromEntries(
          Object.entries(template.params).map(([key, spec]) => [
            key,
            {
              kind: 'choice',
              values: [params[key]],
              unit: 'unit' in spec ? spec.unit : undefined,
            },
          ]),
        ),
      });
      const item = instantiate(fixed, 0);
      const model = modelFrom(item);
      const { a, b } = beamReactions(model);
      expect(asNumber(item.steps[0]?.expected, 'kN')).toBeCloseTo(a, 12);
      expect(asNumber(item.steps[1]?.expected, 'kN')).toBeCloseTo(b, 12);
      expect(a).toBeCloseTo(asNumber(expected.reaction_a, 'kN'), 12);
      expect(b).toBeCloseTo(asNumber(expected.reaction_b, 'kN'), 12);
    });
  }

  it('updates the diagram to match a newly instantiated template with the moved load', () => {
    const create = prepareTemplate(template);
    const original = create(2026);
    const model = modelFrom(original);
    const movedAt = model.points[0]?.at === 3 ? 3.5 : 3;
    const fixed = QuestionTemplate.parse({
      ...template,
      params: {
        ...Object.fromEntries(
          Object.entries(template.params).map(([name, param]) => [
            name,
            {
              kind: 'choice',
              unit: 'unit' in param ? param.unit : undefined,
              values: [
                asNumber(
                  original.params[name],
                  'unit' in param ? (param.unit ?? '') : '',
                ),
              ],
            },
          ]),
        ),
        point_x: { kind: 'choice', unit: 'm', values: [movedAt] },
      },
    });
    const moved = instantiate(fixed, 0);
    const onChange = vi.fn((current: BeamModel) => {
      expect(current).toEqual(modelFrom(moved));
      expect(beamReactions(current).a).toBeCloseTo(
        asNumber(moved.steps[0]?.expected, 'kN'),
        12,
      );
      expect(beamReactions(current).b).toBeCloseTo(
        asNumber(moved.steps[1]?.expected, 'kN'),
        12,
      );
    });
    const { container } = render(
      <BeamLoads
        model={model}
        plots
        interactive={{ pointIndex: 0, step: 0.5, onChange }}
      />,
    );
    fireEvent.change(
      screen.getByRole('slider', { name: 'Point load position' }),
      { target: { value: String(movedAt) } },
    );
    expect(onChange).toHaveBeenCalledOnce();
    const a = valueText(asNumber(moved.steps[0]?.expected, 'kN'));
    const b = valueText(asNumber(moved.steps[1]?.expected, 'kN'));
    expect(container.querySelector('svg desc')?.textContent).toContain(
      `A ${a} kN upwards, B ${b} kN upwards`,
    );
  });

  it('provides distinct correct, follow-through and edge-load misconception values', () => {
    const item = instantiate(template, 99);
    const first = template.steps[0];
    const second = template.steps[1];
    const mistake = first?.misconceptions[0];
    if (second?.answer.type !== 'numeric' || !mistake)
      throw new Error('Expected two numeric steps and a misconception.');
    expect(second.followThrough).toEqual(['reaction_a']);
    const model = modelFrom(item);
    const { a, b } = beamReactions(model);
    const wrongA = asNumber(
      numericQuantity(
        compileExpression(mistake.expr).evaluate({
          ...item.params,
          ...item.derived,
        }),
        parseUnit('kN'),
        'kN',
      ),
      'kN',
    );
    const expression = compileExpression(second.answer.expr);
    expect(wrongA).toBeGreaterThan(a);
    expect(
      asNumber(
        numericQuantity(
          expression.evaluate({
            total: item.derived.total ?? 0,
            $reaction_a: parseQuantity(`${String(a)} kN`),
          }),
          parseUnit('kN'),
          'kN',
        ),
        'kN',
      ),
    ).toBeCloseTo(b, 12);
    expect(
      asNumber(
        numericQuantity(
          expression.evaluate({
            total: item.derived.total ?? 0,
            $reaction_a: parseQuantity(`${String(wrongA)} kN`),
          }),
          parseUnit('kN'),
          'kN',
        ),
        'kN',
      ),
    ).toBeCloseTo(b + a - wrongA, 12);
  });
});

it('labels the load stations and gives the physical right end zero bending moment', () => {
  const { container } = render(
    <BeamLoads
      model={{
        length: 12,
        points: [{ at: 12, force: 8.8 }],
        distributed: [
          { from: 3, to: 9, rate: 3.4 },
          { from: 6, to: 12, rate: 2.9 },
        ],
        selfWeight: 0.6,
      }}
      plots
      showLoadStations
      pointLabelsAbove
      interactive={{ pointIndex: 0, step: 0.5 }}
    />,
  );
  const view = within(container);
  expect(view.getByText('3 m', { exact: true })).toBeTruthy();
  expect(view.getByText('9 m', { exact: true })).toBeTruthy();
  expect(view.getByText('8.8 kN', { exact: true })).toBeTruthy();
  const plot = view.getByRole('img', { name: 'Simply supported beam' });
  expect(plot.querySelector('desc')?.textContent).toContain(
    'ranges from 0 kN·m',
  );
  expect(plot.textContent).not.toContain('0.000000');
  fireEvent.click(view.getByText('Show data table', { exact: true }));
  expect(view.getByRole('table').textContent).not.toContain('0.000000');
});
