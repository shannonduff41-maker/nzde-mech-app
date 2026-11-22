import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { instantiate } from './instantiate';
import { Constants, QuestionTemplate } from '../../content/schema/index';
import { convertQuantity, formatQuantity, formatQuantityParts, parseQuantity } from '../../units/index';
import { seedFrom } from '../random';

import type { ParamSpec } from '../../content/schema/index';
import type { TemplateContext } from './instantiate';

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
    const generate = () => Array.from({ length: 20 }, (_, index) => {
      const item = instantiate(templates[index % templates.length] ?? motion, index + 1);
      return {
        templateId: item.templateId,
        seed: item.seed,
        contentVersion: item.contentVersion,
        params: Object.fromEntries(Object.entries(item.params).map(([key, value]) =>
          [key, typeof value === 'string' ? value : formatQuantity(value, { sigFigs: 8 })],
        )),
        derived: Object.fromEntries(Object.entries(item.derived).map(([key, value]) =>
          [key, formatQuantity(value, { sigFigs: 8 })],
        )),
        stemHtml: item.stemHtml,
        steps: item.steps.map(({ promptHtml, id, expected, marks, answerSpec }) => [
          id, marks, answerSpec.type, promptHtml,
          typeof expected === 'number' || (expected !== null && !Array.isArray(expected))
            ? formatQuantity(expected, { sigFigs: 8 })
            : expected,
        ]),
      };
    });
    const instances = generate();
    expect(generate()).toEqual(instances);
    expect(instances).toMatchSnapshot();
  });

  it('shares the full-precision sample between text, diagram and expected answers', () => {
    const item = instantiate({
      ...motion,
      derived: { distance: 'speed * t', speed: 'start_speed + a*t' },
      constraints: ['speed <= unit(12, "m/s")'],
      stem: 'The {{start}} starts at {{start_speed|km/h|4sf}} and travels {{distance|mm}}.',
      diagram: { component: 'TestDiagram', props: {
        distance: 'distance to cm', label: 'start', visible: 'speed > start_speed',
      } },
      steps: [{
        ...motion.steps[0],
        id: 'speed', marks: 1, hint: [], misconceptions: [], followThrough: [],
        workedSolution: 'Use the given values.',
        prompt: String.raw`Find $v = \frac{d}{t}$ after {{t|s}}.`,
        answer: { type: 'numeric', expr: 'speed', check: 'start_speed + t*a', unit: 'm/s', tolerance: { rel: 0.01 }, unitPenalty: 0.5 },
      }],
    }, 11);

    const { params, derived, steps } = item;
    const speed = Number(String(item.stemHtml.match(/starts at ([\d.]+) km\/h/u)?.[1])) / 3.6;
    const distance = /travels ([\d\u2009]+ mm)/u.exec(item.stemHtml)?.[1] ?? '';
    const time = convertQuantity(params.t === undefined || typeof params.t === 'string' ? NaN : params.t, 's');
    const acceleration = params.a;
    if (typeof time === 'number' || typeof acceleration === 'string' || acceleration === undefined)
      throw new Error('Missing sample quantities.');
    const expectedSpeed = speed + Number(formatQuantityParts(acceleration).magnitude) * time.toNumeric();
    const expectedDistance = expectedSpeed * time.toNumeric();
    expect(derived.speed).toEqual(steps[0]?.expected);
    expect(formatQuantityParts(derived.speed ?? NaN, { unit: 'm/s' }).magnitude).toBe(String(expectedSpeed));
    expect(convertQuantity(parseQuantity(distance), 'm')).toEqual(derived.distance);
    expect(item.diagramProps).toEqual({ distance: expectedDistance * 100, label: params.start, visible: true });

    const fragment = document.createRange().createContextualFragment(steps[0]?.promptHtml ?? '');
    const math = fragment.querySelector('math');
    expect(math?.namespaceURI).toBe('http://www.w3.org/1998/Math/MathML');
    expect(math?.querySelector('mfrac')?.children[0]?.textContent).toBe('d');
    expect(math?.querySelector('mfrac')?.children[1]?.textContent).toBe('t');
    expect(fragment.querySelector('.katex-html')?.getAttribute('aria-hidden')).toBe('true');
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
    expect(instantiate({ ...template, constraints: ['true', constraint(199)] }, 81).params.x)
      .toBe(draws[199]);
    expect(() => instantiate({ ...template, constraints: ['true', constraint(200)] }, 81))
      .toThrow(new RegExp(`${concept.id}.*${constraint(200)}.*200 tries`, 'su'));
  });

  it.each([
    [{ derived: { x: 'y', y: 'x' } }, /Cyclic derived expressions/u],
    [{ derived: { x: '"text"' } }, /finite numeric quantity/u],
    [{ derived: { x: '1/0' } }, /finite numeric quantity/u],
    [{ constraints: ['2'] }, /Constraint must evaluate to a boolean/u],
    [{ diagram: { component: 'Test', props: { x: '1/0' } } }, /finite numeric quantity/u],
    [{ params: { vehicle: { kind: 'choice', values: ['trolley'], unit: 'm' } } }, /text choice cannot have a unit/u],
    [{ params: { pi: { kind: 'choice', values: [1] } } }, /already bound expression name/u],
    [{ params: { vehicle: { kind: 'table', table: 'missing', keyColumn: 'label' } } }, /Unknown constant table/u],
  ])('reports invalid template inputs %j', (overrides, diagnostic) => {
    const input = QuestionTemplate.parse({ ...QuestionTemplate.parse(read('DE0000/modules/m01-motion/templates/speed-concept.json')), ...overrides });
    expect(() => instantiate(input, 1)).toThrow(diagnostic);
  });

  it('evaluates fixed constants and supports independent, unbound templates', () => {
    const item = instantiate({ ...concept, derived: { gravity: 'g' }, stem: '$g = {{gravity|m/s^2}}$.' }, 0);
    expect(formatQuantity(item.derived.gravity ?? NaN)).toBe('9.81 m/s²');
    const { context: _context, ...standalone } = concept;
    expect(instantiate(standalone, 0).contentVersion).toBe('revision:1');
  });
});
