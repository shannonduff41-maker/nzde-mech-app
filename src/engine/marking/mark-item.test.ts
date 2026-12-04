import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { calculateMasteryCredit, markItem } from './index.ts';
import sampleConstants from '../../../content/_sample/_shared/constants.json';
import sampleMisconceptions from '../../../content/_sample/_shared/misconceptions.json';
import notation from '../../../content/_sample/DE0000/modules/m01-motion/templates/acceleration-notation.json';
import describeContent from '../../../content/_sample/DE0000/modules/m01-motion/templates/explain-trace.json';
import tableContent from '../../../content/_sample/DE0000/modules/m01-motion/templates/sensor-table.json';
import sketchContent from '../../../content/_sample/DE0000/modules/m01-motion/templates/sketch-trace.json';
import motion from '../../../content/_sample/DE0000/modules/m01-motion/templates/speed-and-distance.json';
import concept from '../../../content/_sample/DE0000/modules/m01-motion/templates/speed-concept.json';
import misconceptions from '../../../content/_shared/misconceptions.json';
import beam from '../../../test/fixtures/beam-reactions/beam-reactions.json';
import golden from '../../../test/fixtures/marking/tie-bar.golden.json';
import tieBar from '../../../test/fixtures/marking/tie-bar.json';
import { checkTemplate } from '../../content/pipeline/templates.ts';
import {
  Constants,
  Misconceptions,
  QuestionTemplate,
  Step,
} from '../../content/schema/index.ts';
import { formatQuantity } from '../../units/index.ts';
import { choiceOrder } from '../templates/choice-order.ts';
import { instantiate, prepareTemplate } from '../templates/instantiate.ts';

import type { Response, StepMark } from './index.ts';
import type { Difficulty } from '../../content/schema/index.ts';

const catalogue = Misconceptions.parse(misconceptions);
const tie = QuestionTemplate.parse(tieBar);
const sample = {
  contentVersion: 'sample',
  constants: Constants.parse(sampleConstants),
  misconceptions: Misconceptions.parse(sampleMisconceptions),
};

const response = (
  stepId: string,
  raw: Response['raw'],
  extras?: Partial<Response>,
): Response => ({
  stepId,
  raw,
  usedHints: 0,
  revealed: false,
  ms: 100,
  ...extras,
});

const makeItem = (
  answer: unknown,
  difficulty: Difficulty = 'core',
  marks = 2,
) =>
  instantiate(
    {
      ...tie,
      difficulty,
      params: {},
      derived: {},
      constraints: [],
      stem: 'Mark the response.',
      steps: [
        Step.parse({
          id: 'a',
          prompt: 'Write your answer.',
          marks,
          answer,
          workedSolution: 'Use the model answer.',
        }),
      ],
      context: {
        contentVersion: 'test',
        constants: { values: {}, tables: {} },
        misconceptions: catalogue,
      },
    },
    0,
  );

function check(outcome: StepMark['outcome'], awarded: number) {
  return { outcome, awarded };
}

function grade(answer: unknown, raw: Response['raw'], difficulty?: Difficulty) {
  return markItem(makeItem(answer, difficulty), [response('a', raw)]).steps[0];
}

describe('objective answer formats', () => {
  const choice = {
    type: 'choice',
    options: [
      { id: 'a', text: 'Distance' },
      { id: 'b', text: 'Gradient', misconception: 'vt-slope-as-distance' },
      { id: 'c', text: 'Time' },
    ],
    correct: ['a'],
  };
  const multi = { ...choice, multiple: true, correct: ['a', 'c'] };
  const normal = {
    type: 'blank',
    accept: ['split pins', 'section-view'],
    normalise: ['plural', 'whitespace', 'case', 'hyphen'],
  };
  const order = { type: 'order', items: ['a', 'b', 'c', 'd'] };
  const exact = { ...order, scoring: 'exact' };
  const positions = { ...order, scoring: 'position' };
  const match = {
    type: 'match',
    pairs: [
      ['force', 'newton'],
      ['energy', 'joule'],
      ['time', 'second'],
      ['distance', 'metre'],
    ],
  };
  const hotspot = {
    type: 'hotspot',
    diagram: 'example',
    targets: [
      { id: 'a', label: 'Peak' },
      { id: 'b', label: 'Yield' },
    ],
  };
  const textHotspot = {
    ...hotspot,
    regions: [...hotspot.targets, { id: 'c', label: 'Unchanged line' }],
  };
  const self = {
    type: 'self-marked',
    modelAnswer: 'Use the key points.',
    keyPoints: [
      { text: 'Set up equilibrium.', marks: 0.5 },
      { text: 'Find the moment.', marks: 1.5 },
    ],
  };

  it.each<[string, unknown, Response['raw'], StepMark['outcome'], number]>([
    ['single choice', choice, 'a', 'correct', 2],
    ['single choice array', choice, ['a'], 'correct', 2],
    ['single choice distractor', choice, 'b', 'misconception', 0],
    ['single choice incorrect', choice, 'c', 'wrong', 0],
    ['single choice unavailable', choice, 'd', 'wrong', 0],
    ['single choice duplicate', choice, ['a', 'a'], 'wrong', 0],
    ['single choice overselected', choice, ['a', 'b'], 'wrong', 0],
    ['single choice object', choice, { option: 'a' }, 'wrong', 0],
    ['single choice omitted', choice, null, 'blank', 0],
    ['multi-choice exact', multi, ['a', 'c'], 'correct', 2],
    ['multi-choice order independent', multi, ['c', 'a'], 'correct', 2],
    ['multi-choice distractor', multi, ['a', 'b'], 'misconception', 0],
    ['multi-choice missing option', multi, ['a'], 'wrong', 0],
    ['multi-choice repeated option', multi, ['a', 'c', 'a'], 'wrong', 0],
    ['multi-choice unknown option', multi, ['a', 'd'], 'wrong', 0],
    ['multi-choice empty', multi, [], 'blank', 0],
    ['blank case', normal, 'SPLIT PINS', 'correct', 2],
    ['blank whitespace', normal, '   split\t  pins  ', 'correct', 2],
    ['blank plural', normal, 'split pin', 'correct', 2],
    ['blank hyphen', normal, 'section view', 'correct', 2],
    ['blank non-breaking hyphen', normal, 'SECTION‑VIEW', 'correct', 2],
    ['blank hyphen with spaces', normal, 'SECTION - VIEW', 'correct', 2],
    ['blank accepted alias', normal, 'section views', 'correct', 2],
    ['blank unrelated', normal, 'view section', 'wrong', 0],
    ['blank whitespace-only', normal, '    ', 'blank', 0],
    ['blank array', normal, ['split pins'], 'wrong', 0],
    [
      'blank opt-out of case',
      { ...normal, normalise: [] },
      'Split pins',
      'wrong',
      0,
    ],
    [
      'blank opt-out of whitespace',
      { ...normal, normalise: [] },
      ' split pins ',
      'wrong',
      0,
    ],
    [
      'blank opt-out of hyphen',
      { ...normal, normalise: [] },
      'section view',
      'wrong',
      0,
    ],
    [
      'blank opt-out of plural',
      { ...normal, normalise: [] },
      'split pin',
      'wrong',
      0,
    ],
    [
      'blank joins hyphen variants when whitespace is exact',
      { ...normal, normalise: ['hyphen'] },
      'section - view',
      'correct',
      2,
    ],
    [
      'blank regular -es plural',
      { ...normal, accept: ['box'] },
      'boxes',
      'correct',
      2,
    ],
    [
      'blank regular -ies plural',
      { ...normal, accept: ['battery'] },
      'batteries',
      'correct',
      2,
    ],
    [
      'blank no false gas plural',
      { ...normal, accept: ['ga'] },
      'gas',
      'wrong',
      0,
    ],
    [
      'blank no false stress plural',
      { ...normal, accept: ['stres'] },
      'stress',
      'wrong',
      0,
    ],
    ['order fields full', positions, ['a', 'b', 'c', 'd'], 'correct', 2],
    ['order fields mixed', positions, ['a', '', 'd', 'c'], 'partial', 0.5],
    ['order fields with gaps', positions, ['', '', '', 'd'], 'partial', 0.5],
    ['order fields missing', positions, ['b', 'a', 'd', 'c'], 'wrong', 0],
    ['order fields repeated', positions, ['a', 'a'], 'wrong', 0],
    ['order fields unknown', positions, ['other', '', ''], 'wrong', 0],
    ['order fields scalar', positions, 'a', 'wrong', 0],
    ['order exact', exact, ['a', 'b', 'c', 'd'], 'correct', 2],
    ['order exact wrong', exact, ['a', 'b', 'd', 'c'], 'wrong', 0],
    ['order exact missing', exact, ['a', 'b', 'c'], 'wrong', 0],
    ['order LCS exact', order, ['a', 'b', 'c', 'd'], 'correct', 2],
    ['order LCS swap', order, ['b', 'a', 'c', 'd'], 'partial', 1.5],
    ['order LCS reversal', order, ['d', 'c', 'b', 'a'], 'partial', 0.5],
    ['order LCS subsequence', order, ['b', 'd'], 'partial', 1],
    ['order LCS reordered subsequence', order, ['d', 'b'], 'partial', 0.5],
    ['order LCS duplicate', order, ['a', 'b', 'c', 'd', 'a'], 'wrong', 0],
    ['order LCS unknown', order, ['a', 'b', 'c', 'd', 'unknown'], 'wrong', 0],
    ['order scalar', order, 'abcd', 'wrong', 0],
    [
      'match full',
      match,
      { time: 'second', distance: 'metre', energy: 'joule', force: 'newton' },
      'correct',
      2,
    ],
    [
      'match one correct',
      match,
      { force: 'newton', time: 'joule' },
      'partial',
      0.5,
    ],
    [
      'match two correct',
      match,
      { time: 'second', energy: 'joule' },
      'partial',
      1,
    ],
    [
      'match all swapped',
      match,
      { time: 'joule', energy: 'second' },
      'wrong',
      0,
    ],
    [
      'match repeated right',
      match,
      { force: 'newton', time: 'newton' },
      'wrong',
      0,
    ],
    [
      'match unexpected key',
      match,
      { invalid: 'newton', force: 'newton' },
      'wrong',
      0,
    ],
    [
      'match unexpected value type',
      match,
      { force: { id: 'newton' } },
      'wrong',
      0,
    ],
    ['match array', match, ['newton', 'joule'], 'wrong', 0],
    ['match empty', match, {}, 'blank', 0],
    ['hotspot all', hotspot, ['a', 'b'], 'correct', 2],
    ['text hotspot full', textHotspot, ['a', 'b'], 'correct', 2],
    ['text hotspot wrong excerpt', textHotspot, ['c'], 'wrong', 0],
    ['hotspot unordered', hotspot, ['b', 'a'], 'correct', 2],
    ['hotspot missing', hotspot, 'a', 'wrong', 0],
    ['hotspot repeated', hotspot, ['a', 'b', 'a'], 'wrong', 0],
    ['hotspot click everything', hotspot, ['a', 'b', 'c'], 'wrong', 0],
    ['hotspot empty', hotspot, [], 'blank', 0],
    ['self mark all', self, ['0', '1'], 'self-marked', 2],
    ['self mark first', self, ['0'], 'self-marked', 0.5],
    ['self mark second', self, ['1'], 'self-marked', 1.5],
    ['self mark duplicate', self, ['1', '1'], 'wrong', 0],
    ['self mark unknown', self, ['2'], 'wrong', 0],
    ['self mark noncanonical index', self, ['01'], 'wrong', 0],
    ['self mark unchecked', self, [], 'self-marked', 0],
    ['self mark scalar', self, '1', 'wrong', 0],
    ['self mark omitted', self, null, 'blank', 0],
  ])('%s', (_label, answer, raw, outcome, awarded) => {
    expect(grade(answer, raw)).toMatchObject(check(outcome, awarded));
  });

  it('looks up choice misconception feedback in the catalogue', () => {
    expect(grade(choice, 'b')).toMatchObject({
      misconceptionId: 'vt-slope-as-distance',
      feedback: [misconceptions['vt-slope-as-distance'].description],
    });
  });

  it('does not emit a misconception ID absent from the catalogue', () => {
    const item = makeItem(choice);
    expect(
      markItem({ ...item, misconceptionCatalogue: {} }, [response('a', 'b')])
        .steps[0],
    ).toMatchObject(check('wrong', 0));
  });

  it('delegates a saved sketch with item parameters and the step ID', () => {
    const item = makeItem({ type: 'grid-sketch', generator: 'segments' });
    const raw = { segments: [[0, 0, 1, 1]] };
    const result = markItem(item, [response('a', raw)], {
      markGridSketch: (id, question, step, sketch) => {
        expect([id, question, step, sketch]).toEqual([
          'segments',
          item,
          item.steps[0],
          raw,
        ]);
        return { awarded: 1, feedback: ['Check the hidden edge.'] };
      },
    });
    expect(result.steps).toEqual([
      {
        ...check('partial', 1),
        stepId: 'a',
        max: 2,
        feedback: ['Check the hidden edge.'],
      },
    ]);
  });

  it.each([0, 0.5, 2, -1, 3, Number.NaN, Infinity])(
    'handles grid delegate score %s',
    (score) => {
      const item = makeItem({ type: 'grid-sketch', generator: 'segments' });
      const result = markItem(
        item,
        [response('a', { segments: [[0, 0, 1, 1]] })],
        {
          markGridSketch: () => ({ awarded: score, feedback: [] }),
        },
      );
      const valid = Number.isFinite(score) && score >= 0 && score <= 2;
      const outcome =
        score === 2 ? 'correct' : valid && score > 0 ? 'partial' : 'wrong';
      expect(result.steps[0]).toMatchObject(check(outcome, valid ? score : 0));
    },
  );

  it.each<[Response['raw'], StepMark['outcome']]>([
    ['a', 'wrong'],
    [null, 'blank'],
    [{ segments: [] }, 'wrong'],
  ])('handles sketch without an available delegate %j', (raw, outcome) => {
    expect(
      grade({ type: 'grid-sketch', generator: 'segments' }, raw),
    ).toMatchObject(check(outcome, 0));
  });
});

describe('numeric and notation', () => {
  const spec = { type: 'numeric', expr: '10 m', check: '5 m * 2', unit: 'm' };
  const sci = { ...spec, type: 'notation', form: 'scientific', sigFigs: 3 };
  const eng = { ...sci, form: 'engineering' };
  const prefix = {
    ...sci,
    expr: '720 pW',
    unit: 'nW',
    form: 'prefix',
    sigFigs: 2,
  };
  const bare = { ...spec, expr: '0', unit: '1' };

  it.each<[string, unknown, Response['raw'], StepMark['outcome'], number]>([
    ['matching unit', spec, '10 m', 'correct', 2],
    ['larger unit', spec, '0.010 km', 'correct', 2],
    ['smaller unit', spec, '1000 cm', 'correct', 2],
    ['millimetres', spec, '10000 mm', 'correct', 2],
    ['missing unit', spec, '10', 'unit-error', 1.5],
    ['missing unit wrong magnitude', spec, '500', 'wrong', 0],
    ['length not area', spec, '10 m²', 'unit-error', 0],
    ['length not force', spec, '10 N', 'unit-error', 0],
    ['explicit dimensionless', spec, '10 1', 'unit-error', 0],
    ['unknown unit', spec, '10 rabbits', 'unit-error', 0],
    [
      'zero configured unit penalty',
      { ...spec, unitPenalty: 0 },
      '10',
      'unit-error',
      2,
    ],
    ['relative upper boundary', spec, '10.1 m', 'correct', 2],
    ['relative lower boundary', spec, '9.9 m', 'correct', 2],
    ['relative outside upper', spec, '10.101 m', 'wrong', 0],
    ['relative outside lower', spec, '9.899 m', 'wrong', 0],
    [
      'absolute upper boundary',
      { ...spec, tolerance: { rel: 0, abs: 2 } },
      '12 m',
      'correct',
      2,
    ],
    [
      'absolute outside boundary',
      { ...spec, tolerance: { rel: 0, abs: 2 } },
      '12.00001 m',
      'wrong',
      0,
    ],
    [
      'absolute in listed unit across conversion',
      { ...spec, tolerance: { rel: 0, abs: 2 } },
      '1200 cm',
      'correct',
      2,
    ],
    [
      'relative larger than absolute',
      { ...spec, tolerance: { rel: 0.1, abs: 0.5 } },
      '11 m',
      'correct',
      2,
    ],
    [
      'absolute-only authored tolerance still has relative default',
      { ...spec, tolerance: { abs: 0.001 } },
      '10.08 m',
      'correct',
      2,
    ],
    [
      'exact by tolerance',
      { ...spec, tolerance: { rel: 0 } },
      '10.0001 m',
      'wrong',
      0,
    ],
    ['zero scalar', bare, '0', 'correct', 2],
    ['zero explicit dimensionless', bare, '0 1', 'correct', 2],
    ['negative zero', bare, '−0', 'correct', 2],
    ['tiny non-zero against zero', bare, '1e-320', 'wrong', 0],
    [
      'absolute nonzero near zero',
      { ...bare, tolerance: { abs: 1e-300 } },
      '−1e-300',
      'correct',
      2,
    ],
    ['wrong dimension on scalar zero', bare, '0 N', 'unit-error', 0],
    ['no value', spec, '', 'blank', 0],
    ['array as numeric', spec, ['10 m'], 'wrong', 0],
    ['object as numeric', spec, { value: '10 m' }, 'wrong', 0],
    ['no number', spec, 'm', 'wrong', 0],
    ['not a finite number', spec, 'NaN', 'wrong', 0],
    ['number overflow', spec, '1e309 m', 'wrong', 0],
    ['number underflow', spec, '1e-400 m', 'wrong', 0],
    ['reject evaluating arithmetic', spec, '5*2 m', 'unit-error', 0],
    [
      'area square conversion',
      { ...spec, expr: '1 mm^2', unit: 'm²' },
      '1e-6 m²',
      'correct',
      2,
    ],
    [
      'area times prefix once',
      { ...spec, expr: '1 mm^2', unit: 'm²' },
      '1e-3 m²',
      'wrong',
      0,
    ],
    [
      'stress unit equivalence',
      { ...spec, expr: '8 GPa', unit: 'MPa' },
      '8000 N/mm²',
      'correct',
      2,
    ],
    [
      'kilowatt hour factor',
      { ...spec, expr: '1 kWh', unit: 'MJ' },
      '3.6 MJ',
      'correct',
      2,
    ],
    [
      'wrong kilowatt hour value',
      { ...spec, expr: '1 kWh', unit: 'MJ' },
      '600000 J',
      'wrong',
      0,
    ],
    [
      'mass instead of force',
      { ...spec, expr: '10 kN', unit: 'kN' },
      '10 kg',
      'unit-error',
      0,
    ],
    [
      'temperature conversion',
      { ...spec, expr: '293.15 K', unit: '°C' },
      '20 °C',
      'correct',
      2,
    ],
    [
      'temperature tolerance in display scale',
      { ...spec, expr: '293.15 K', unit: '°C' },
      '293.36 K',
      'wrong',
      0,
    ],
    [
      'temperature is absolute',
      { ...spec, expr: '293.15 K', unit: '°C' },
      'delta 20 K',
      'unit-error',
      0,
    ],
    [
      'temperature is a difference',
      { ...spec, expr: '10 deltaK', unit: 'deltaK', sigFigs: 2 },
      'delta 10. K',
      'correct',
      2,
    ],
    [
      'negative with trailing zeros',
      { ...spec, expr: '-0.123 m', sigFigs: 4 },
      '−0.1230 m',
      'correct',
      2,
    ],
    [
      'understated precision',
      { ...spec, sigFigs: 3 },
      '10 m',
      'sigfig-error',
      1.5,
    ],
    ['overstated precision', { ...spec, sigFigs: 3 }, '10.00 m', 'correct', 2],
    [
      'decimal point makes zeros significant',
      { ...spec, sigFigs: 2 },
      '10. m',
      'correct',
      2,
    ],
    [
      'explicit exponent makes zeros significant',
      { ...spec, sigFigs: 3 },
      '100e-1 m',
      'correct',
      2,
    ],
    [
      'explicit precision of zero',
      { ...bare, sigFigs: 3 },
      '0.00',
      'correct',
      2,
    ],
    [
      'precision with thin-space grouping',
      { ...spec, expr: '12300 m', sigFigs: 3 },
      '12 300 m',
      'correct',
      2,
    ],
    [
      'precision with grouped decimal digits',
      { ...spec, expr: '0.0123 m', sigFigs: 4 },
      '0.012 30 m',
      'correct',
      2,
    ],
    [
      'correctly rounded to one significant figure',
      { ...spec, expr: '14 m', sigFigs: 1 },
      '1e1 m',
      'correct',
      2,
    ],
    [
      'rounded in the submitted scale',
      { ...spec, unit: 'K', expr: '20 degC', sigFigs: 1 },
      '2e1 °C',
      'correct',
      2,
    ],
    ['scientific e', sci, '1.00e1 m', 'correct', 2],
    ['scientific unicode', sci, '1.00 × 10¹ m', 'correct', 2],
    ['scientific caret', sci, '+1.00 x 10^1 m', 'correct', 2],
    ['scientific rather than plain', sci, '10.0 m', 'wrong', 0],
    ['scientific non-normalised', sci, '10.0e0 m', 'wrong', 0],
    ['scientific wrong precision', sci, '1.0e1 m', 'sigfig-error', 1.5],
    ['scientific wrong unit scale', sci, '1.00e3 cm', 'wrong', 0],
    ['scientific no unit', sci, '1.00e1', 'unit-error', 1.5],
    ['scientific wrong unit dimension', sci, '1.00e1 N', 'unit-error', 0],
    ['engineering exact', eng, '10.0e0 m', 'correct', 2],
    ['engineering normalisation', eng, '0.0100e3 m', 'wrong', 0],
    ['engineering exponent multiple of three', eng, '1.00e1 m', 'wrong', 0],
    [
      'engineering rounded with carry',
      { ...eng, expr: '999.9 m' },
      '1.00e3 m',
      'correct',
      2,
    ],
    [
      'engineering rounded value at wrong precision',
      { ...eng, expr: '999.9 m' },
      '1.0e3 m',
      'sigfig-error',
      1.5,
    ],
    [
      'engineering precision in integer coefficient',
      { ...eng, expr: '720 pW', unit: 'W' },
      '720e-12 W',
      'correct',
      2,
    ],
    [
      'engineering mantissa five figures cannot fit with trailing zeros',
      { ...eng, expr: '720 pW', unit: 'W' },
      '720.00e-12 W',
      'correct',
      2,
    ],
    ['engineering wrong value', eng, '11.0e0 m', 'wrong', 0],
    ['engineering zero', { ...eng, expr: '0 m' }, '0.00e0 m', 'correct', 2],
    [
      'engineering zero with non-zero exponent',
      { ...eng, expr: '0 m' },
      '0.00e-3 m',
      'wrong',
      0,
    ],
    ['prefix expected', prefix, '0.72 nW', 'correct', 2],
    ['prefix long name alias', prefix, '0.72 nanowatt', 'correct', 2],
    ['prefix wrong scale', prefix, '720 pW', 'wrong', 0],
    ['prefix exponent disallowed', prefix, '7.2e-1 nW', 'wrong', 0],
    ['prefix required', prefix, '0.72', 'wrong', 0],
    ['prefix extra precision', prefix, '0.720 nW', 'correct', 2],
  ])('%s', (_label, answer, raw, outcome, awarded) => {
    expect(grade(answer, raw)).toMatchObject(check(outcome, awarded));
  });

  it.each([
    ['exam', undefined, '10.05 m', 'correct'],
    ['exam', undefined, '10.06 m', 'wrong'],
    ['exam', { rel: 0.01 }, '10.06 m', 'correct'],
    ['core', undefined, '10.06 m', 'correct'],
  ] as const)(
    '%s tolerance with explicit precision and override %j with %s',
    (difficulty, tolerance, raw, outcome) => {
      expect(
        grade({ ...spec, sigFigs: 4, tolerance }, raw, difficulty)?.outcome,
      ).toBe(outcome);
    },
  );

  it('includes a decimal absolute tolerance boundary', () => {
    expect(
      grade({ ...bare, expr: '0.1', tolerance: { rel: 0, abs: 0.3 } }, '0.4'),
    ).toMatchObject(check('correct', 2));
  });

  it.each([
    ['19.95 °C', 'correct', 2],
    ['20.05 °C', 'correct', 2],
    ['293.10 K', 'correct', 2],
    ['293.20 K', 'correct', 2],
    ['20.050001 °C', 'wrong', 0],
  ] as const)(
    'marks %s against a 0.05 °C tolerance across an affine conversion',
    (raw, outcome, awarded) => {
      expect(
        grade(
          {
            ...spec,
            expr: '293.15 K',
            unit: '°C',
            tolerance: { rel: 0, abs: 0.05 },
          },
          raw,
        ),
      ).toMatchObject(check(outcome, awarded));
    },
  );

  it('does not let rounding slack overwhelm a tight relative tolerance', () => {
    const exact = { ...bare, expr: '1', tolerance: { rel: 1e-18 } };
    expect(grade(exact, '1')).toMatchObject(check('correct', 2));
    expect(grade(exact, '1.0000000000000004')).toMatchObject(check('wrong', 0));
  });

  it('can reject a value even when the rounded model or converted value would overflow', () => {
    const specWithPrecision = {
      ...spec,
      expr: '1.79e308 m',
      sigFigs: 1,
      tolerance: { rel: 0 },
    };
    expect(grade(specWithPrecision, '1.7e308 m')).toMatchObject(
      check('wrong', 0),
    );
    expect(grade(specWithPrecision, '1 mm')).toMatchObject(check('wrong', 0));
  });

  it('reports a malformed numeric instance as an authoring error', () => {
    const item = makeItem(spec);
    expect(() =>
      markItem(
        {
          ...item,
          steps: item.steps.map((step) => ({ ...step, expected: null })),
        },
        [response('a', '10 m')],
      ),
    ).toThrow('Missing expected quantity');
  });

  it.each([
    [-1e-290, '−1.0100e-290', 'correct'],
    [-1e-290, '−1.0101e-290', 'wrong'],
    [1e-290, '0', 'wrong'],
    [1e-290, '−1e-290', 'wrong'],
    [1e290, '1.0100e290', 'correct'],
    [1e290, '1.0101e290', 'wrong'],
    [-1e290, '−0.9900e290', 'correct'],
    [-1e290, '−0.9899e290', 'wrong'],
    [1.7e308, '−1.7e308', 'wrong'],
    [Number.MIN_VALUE, '1e-323', 'wrong'],
    [Number.MIN_VALUE, '5e-324', 'correct'],
    [-Number.MIN_VALUE, '0', 'wrong'],
  ] as const)(
    'scales relative comparisons for %s with %s',
    (expected, raw, outcome) => {
      expect(grade({ ...bare, expr: String(expected) }, raw)?.outcome).toBe(
        outcome,
      );
    },
  );

  it('distinguishes adjacent rounded values when the requested precision permits it', () => {
    const exact = {
      ...bare,
      expr: '1',
      sigFigs: 17,
      tolerance: { rel: 0 },
    };
    expect(grade(exact, '1.0000000000000000')).toMatchObject(
      check('correct', 2),
    );
    expect(grade(exact, '1.0000000000000004')).toMatchObject(check('wrong', 0));
  });

  it.each([
    [-1.2345e-290, '−1.23e-290'],
    [1.2345e290, '1.23e290'],
    [-9.995e290, '−1.00e291'],
    [-9.995e-290, '−1.00e-289'],
    [Number('1.2345e-320'), '1.23e-320'],
    [1.7e308, '1.70e308'],
  ] as const)(
    'compares significant figures for %s with %s',
    (expected, raw) => {
      expect(
        grade({ ...sci, expr: String(expected), unit: '1' }, raw),
      ).toMatchObject(check('correct', 2));
    },
  );
});

describe('consequential and mastery credit', () => {
  const context = {
    contentVersion: 'tie',
    constants: { values: {}, tables: {} },
    misconceptions: catalogue,
  };
  const steps = ['area', 'stress', 'strain', 'extension'];
  const first = golden[0];
  if (!first) throw new Error('Expected the tie-bar golden case.');
  const makeTie = (params: typeof first.params) =>
    instantiate(
      {
        ...tie,
        params: {
          d: { kind: 'choice', values: [params.d], unit: 'mm' },
          F: { kind: 'choice', values: [params.F], unit: 'kN' },
          L: { kind: 'choice', values: [params.L], unit: 'm' },
          E: { kind: 'choice', values: [params.E], unit: 'GPa' },
        },
        context,
      },
      1,
    );
  const submit = (raw: readonly string[]) =>
    raw.map((value, index) => response(steps[index] ?? 'unknown', value));
  const item = makeTie(first.params);
  const wrongDiameter = ['452.4 mm²', '39.79 MPa', '1.989e-4', '0.2984 mm'];

  it('passes the content pipeline’s 500-seed check with an independent route for each step', () => {
    const issues: string[] = [];
    checkTemplate(
      {
        source: {
          path: 'test/fixtures/marking/tie-bar.json',
          text: JSON.stringify(tieBar),
          line: () => 1,
        },
        data: tie,
      },
      context.constants,
      context.contentVersion,
      (_source, _field, message) => issues.push(message),
    );
    expect(issues).toEqual([]);
  });

  it.each(golden)(
    'awards 6/6 to the independent case with $params.d mm diameter',
    ({ params, expected }) => {
      expect(markItem(makeTie(params), submit(expected))).toMatchObject({
        awarded: 6,
        max: 6,
        durationMs: 400,
      });
    },
  );

  it('detects diameter as radius and awards full consequential marks on all three following steps', () => {
    const result = markItem(item, submit(wrongDiameter));
    expect(result.awarded).toBe(5);
    expect(result.steps).toMatchObject([
      {
        ...check('misconception', 0),
        misconceptionId: 'diameter-as-radius',
        feedback: ['Halve the diameter to get the radius before squaring it.'],
      },
      check('follow-through', 2),
      check('follow-through', 1),
      check('follow-through', 2),
    ]);
  });

  it('preserves consequential method marks and limits a bad result unit to one mark in a mock', () => {
    const firstThree = ['452.4 mm²', '39.79 MPa', '1.989e-4'];
    const result = markItem(item, submit([...firstThree, '0.298 s']), {
      exam: true,
    });
    expect(result.steps).toMatchObject([
      check('misconception', 0),
      check('follow-through', 2),
      check('follow-through', 1),
      { ...check('unit-error', 1), deductions: [{ cause: 'unit', marks: 1 }] },
    ]);
    const both = markItem(
      item,
      submit(['113.1 mm²', '159.2 MPa', '8e-4', '1.2']),
      { exam: true },
    );
    expect(both.steps.at(-1)).toMatchObject({
      awarded: 1,
      deductions: [
        { cause: 'rounding', marks: 0.5 },
        { cause: 'unit', marks: 0.5 },
      ],
    });
  });

  it.each([
    [
      'final unit omitted',
      ['113.1 mm²', '159.2 MPa', '7.958e-4', '1.194'],
      5.5,
      ['correct', 'correct', 'correct', 'unit-error'],
    ],
    [
      'multiple units omitted',
      ['113.1', '159.2', '7.958e-4', '1.194'],
      5.5,
      ['unit-error', 'unit-error', 'correct', 'unit-error'],
    ],
    [
      'wrong dimension on the final answer',
      ['113.1 mm²', '159.2 MPa', '7.958e-4', '1.194 s'],
      4,
      ['correct', 'correct', 'correct', 'unit-error'],
    ],
    [
      'wrong dimension also disables that follow-through',
      ['452.4 m', '39.79 MPa', '1.989e-4', '0.2984 mm'],
      3,
      ['unit-error', 'wrong', 'follow-through', 'follow-through'],
    ],
    [
      'correct downstream beats follow-through',
      ['452.4 mm²', '159.2 MPa', '7.958e-4', '1.194 mm'],
      5,
      ['misconception', 'correct', 'correct', 'correct'],
    ],
    [
      'division by zero cannot award follow-through',
      ['0 mm²', '100 MPa', '5e-4', '0.75 mm'],
      3,
      ['wrong', 'wrong', 'follow-through', 'follow-through'],
    ],
    [
      'area prefix applied once',
      ['0.1131 mm²', '159.2 MPa', '7.958e-4', '1.194 mm'],
      5,
      ['misconception', 'correct', 'correct', 'correct'],
    ],
    [
      'unrecognised prior unit cannot award follow-through',
      ['452.4 mmmm', '39.79 MPa'],
      0,
      ['unit-error', 'wrong', 'blank', 'blank'],
    ],
    [
      'blank prior submission cannot award follow-through',
      ['', '39.79 MPa'],
      0,
      ['blank', 'wrong', 'blank', 'blank'],
    ],
    [
      'wrong area without unit can drive downstream',
      ['452.4', '39.79 MPa', '1.989e-4', '0.2984 mm'],
      5,
      ['misconception', 'follow-through', 'follow-through', 'follow-through'],
    ],
  ] as const)('%s', (_label, raw, awarded, outcomes) => {
    const result = markItem(item, submit(raw));
    expect(result.awarded).toBe(awarded);
    expect(result.steps.map((step) => step.outcome)).toEqual(outcomes);
  });

  it('tracks the small-area misconception by its catalogue ID', () => {
    expect(markItem(item, submit(['0.1131 mm²'])).steps[0]).toMatchObject({
      misconceptionId: 'area-prefix-once',
    });
  });

  it('uses sampled, derived and shared constant quantities when recalculating', () => {
    const dependent = instantiate(
      {
        ...tie,
        constraints: [],
        stem: 'Water is flowing at the stated depth.',
        params: { depth: { kind: 'choice', values: [5], unit: 'm' } },
        derived: { twiceDepth: 'depth * 2' },
        context: {
          ...context,
          constants: Constants.parse({
            values: {
              grav: {
                value: 9.81,
                unit: 'm/s^2',
                source: 'Given in the question.',
              },
            },
            tables: {},
          }),
        },
        steps: [
          Step.parse({
            id: 'depth',
            marks: 1,
            prompt: 'Find the depth.',
            workedSolution: 'Use the given depth.',
            answer: {
              type: 'numeric',
              expr: 'twiceDepth',
              check: 'depth + depth',
              unit: 'm',
            },
          }),
          Step.parse({
            id: 'speed',
            marks: 1,
            prompt: 'Find the speed.',
            workedSolution: 'Apply energy conservation.',
            answer: {
              type: 'numeric',
              expr: 'sqrt(grav * ($depth + twiceDepth))',
              check: 'sqrt(grav * 4 * depth)',
              unit: 'm/s',
            },
            followThrough: ['depth'],
          }),
        ],
      },
      2,
    );
    expect(
      markItem(dependent, [
        response('depth', '200 cm'),
        response('speed', '10.85 m/s'),
      ]).steps,
    ).toMatchObject([check('wrong', 0), check('follow-through', 1)]);
    expect(
      markItem(dependent, [
        response('depth', '−11 m'),
        response('speed', '0 m/s'),
      ]).steps[1],
    ).toMatchObject(check('wrong', 0));
  });

  it('applies both deductions at most once and never makes a step negative', () => {
    const firstStep = item.steps[0];
    if (!firstStep || firstStep.answerSpec.type !== 'numeric')
      throw new Error('Expected numeric area.');
    const step = {
      ...firstStep,
      marks: 0.75,
      answerSpec: {
        ...firstStep.answerSpec,
        sigFigs: 3,
        tolerance: { rel: 0.05 },
      },
    };
    const result = markItem(
      { ...item, steps: [step, { ...step, id: 'second' }] },
      [response('area', '1.1e2'), response('second', '1.1e2')],
    );
    expect(
      result.steps.map(({ awarded, feedback }) => [awarded, feedback.length]),
    ).toEqual([
      [0, 3],
      [0.75, 3],
    ]);
    expect(result.awarded).toBe(0.75);
  });

  it('deducts once for significant figures when all four steps request precision', () => {
    const result = markItem(
      {
        ...item,
        steps: item.steps.map((step) =>
          step.answerSpec.type === 'numeric'
            ? {
                ...step,
                answerSpec: {
                  ...step.answerSpec,
                  sigFigs: 3,
                  tolerance: { rel: 0.05 },
                },
              }
            : step,
        ),
      },
      submit(first.expected).map((entry) => ({
        ...entry,
        raw:
          typeof entry.raw === 'string'
            ? entry.raw.replace(/^(\S+)/u, (value) =>
                Number(value).toPrecision(2),
              )
            : entry.raw,
      })),
    );
    expect(result.awarded).toBe(5.5);
    expect(result.steps.every((step) => step.outcome === 'sigfig-error')).toBe(
      true,
    );
  });

  it.each([0, 1, 2, 3, 4])(
    'uses %s hints as a step multiplier',
    (usedHints) => {
      const responses = submit(first.expected).map((entry) => ({
        ...entry,
        usedHints,
      }));
      const result = markItem(item, responses);
      expect(result.awarded).toBe(6);
      expect(calculateMasteryCredit(result, responses)).toBeCloseTo(
        0.8 ** usedHints,
        15,
      );
    },
  );

  it('weights by step marks and grants no mastery credit on reveal', () => {
    const responses = submit(first.expected).map((entry) => ({
      ...entry,
      usedHints: entry.stepId === 'stress' ? 2 : 0,
      revealed: entry.stepId === 'extension',
    }));
    const result = markItem(item, responses);
    expect(result.awarded).toBe(6);
    expect(calculateMasteryCredit(result, responses)).toBeCloseTo(
      (2 + 2 * 0.64) / 6,
      15,
    );
  });

  it('credits ordinary rungs and zeroes the same step when its show-me rung is opened', () => {
    const hinted = submit(first.expected).map((entry) =>
      entry.stepId === 'area' ? { ...entry, usedHints: 2 } : entry,
    );
    const disclosed = hinted.map((entry) =>
      entry.stepId === 'area' ? { ...entry, revealed: true } : entry,
    );
    const result = markItem(item, disclosed);
    expect(result.awarded).toBe(6);
    expect(calculateMasteryCredit(result, hinted)).toBeCloseTo(
      (5 + 0.8 ** 2) / 6,
    );
    expect(calculateMasteryCredit(result, disclosed)).toBeCloseTo(5 / 6);
  });

  it('uses the latest response for a step and includes only question step durations', () => {
    const responses = [
      response('area', '452.4 mm²', { ms: 500, usedHints: 4 }),
      response('alien', '40 W'),
      ...submit(first.expected),
    ];
    const result = markItem(item, responses);
    expect([
      result.awarded,
      result.durationMs,
      calculateMasteryCredit(result, responses),
    ]).toEqual([6, 400, 1]);
  });

  it('uses the configured self-marked cap until the skill has an objective pass', () => {
    const item = makeItem({
      type: 'self-marked',
      modelAnswer: 'State the method.',
      keyPoints: [{ text: 'Give the reason.', marks: 2 }],
    });
    const responses = [response('a', ['0'], { usedHints: 1 })];
    const result = markItem(item, responses);
    expect(result.awarded).toBe(2);
    expect(calculateMasteryCredit(result, responses)).toBe(0.6 * 0.8);
    expect(
      calculateMasteryCredit(result, responses, { objectivePass: true }),
    ).toBe(0.8);
    expect(
      calculateMasteryCredit(result, responses, {
        policy: { selfMarkedCreditCap: 0.4, hintCreditMultiplier: 0.5 },
      }),
    ).toBe(0.2);
    expect(
      calculateMasteryCredit(result, [
        { ...response('a', ['0']), revealed: true },
      ]),
    ).toBe(0);
    expect(calculateMasteryCredit(result, [])).toBe(0);
    expect(calculateMasteryCredit({ ...result, max: 0, steps: [] }, [])).toBe(
      0,
    );
  });
});

describe('correct answers on five parameterised templates', () => {
  const templates = [
    { ...QuestionTemplate.parse(motion), context: sample },
    { ...QuestionTemplate.parse(notation), context: sample },
    { ...QuestionTemplate.parse(concept), context: sample },
    QuestionTemplate.parse(beam),
    tie,
  ];

  it.each(templates)(
    'awards full marks on 500 random instances of $id',
    (template) => {
      const generate = prepareTemplate(template);
      fc.assert(
        fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
          const item = generate(seed);
          const responses = item.steps.map(({ id, answerSpec, expected }) => {
            if (answerSpec.type === 'choice')
              return response(id, answerSpec.correct);
            if (
              (answerSpec.type === 'numeric' ||
                answerSpec.type === 'notation') &&
              expected !== null &&
              !Array.isArray(expected)
            ) {
              return response(
                id,
                formatQuantity(expected, {
                  unit: answerSpec.unit,
                  notation:
                    answerSpec.type === 'notation'
                      ? answerSpec.form === 'prefix'
                        ? 'fixed'
                        : answerSpec.form
                      : 'scientific',
                  sigFigs: answerSpec.sigFigs ?? 3,
                }),
              );
            }
            throw new Error(
              `Supply the correct answer representation for ${answerSpec.type}.`,
            );
          });
          const result = markItem(item, responses);
          expect(result.awarded).toBe(result.max);
          expect(calculateMasteryCredit(result, responses)).toBe(1);
        }),
        { seed: 4101, numRuns: 500 },
      );
    },
  );
});

describe('exam answer formats', () => {
  it('marks each table cell and keeps half marks', () => {
    const item = instantiate(QuestionTemplate.parse(tableContent), 3);
    expect(
      markItem(
        item,
        [response('outward', ' Positive '), response('return', 'positive')],
        { exam: true },
      ),
    ).toMatchObject({
      awarded: 0.5,
      max: 1,
      steps: [check('correct', 0.5), check('wrong', 0)],
    });
  });

  it('caps alternative points and keeps self-marked evidence capped', () => {
    const item = instantiate(QuestionTemplate.parse(describeContent), 2);
    const responses = [response('explain', ['0', '1', '2'])];
    const mark = markItem(item, responses, { exam: true });
    expect(mark).toMatchObject({
      awarded: 1,
      max: 1,
      steps: [check('self-marked', 1)],
    });
    expect(calculateMasteryCredit(mark, responses)).toBeLessThan(1);
    expect(
      calculateMasteryCredit(mark, responses, { objectivePass: true }),
    ).toBe(1);
    expect(markItem(item, [response('explain', ['2'])]).awarded).toBe(0.5);
  });

  it('awards a single sketch mark for each significant feature ticked', () => {
    const item = instantiate(QuestionTemplate.parse(sketchContent), 2);
    expect(
      markItem(item, [response('sketch', ['1'])], { exam: true }),
    ).toMatchObject({ awarded: 1, max: 2 });
    expect(markItem(item, [response('sketch', ['1', '1'])]).awarded).toBe(0);
  });

  it('marks by ID in every shuffled order, fixes anchors and replays saved orders', () => {
    const item = makeItem({
      type: 'choice',
      options: [
        { id: 'a', text: 'One' },
        { id: 'b', text: 'Two', misread: true },
        { id: 'c', text: 'Three' },
        { id: 'd', text: 'None', fixed: true },
      ],
      correct: ['a'],
    });
    const answer = item.steps[0]?.answerSpec;
    if (answer?.type !== 'choice') throw new Error('Expected a choice item.');
    const orders = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const order = choiceOrder(answer, seed).map(({ id }) => id);
      expect(order.at(-1)).toBe('d');
      orders.add(order.join(''));
      expect(choiceOrder(answer, seed + 1, order).map(({ id }) => id)).toEqual(
        order,
      );
      expect(
        markItem(item, [response('a', 'a', { optionOrder: order })]).awarded,
      ).toBe(2);
    }
    expect(orders.size).toBe(6);
    expect(choiceOrder(answer, 0, ['a', 'b', 'c', 'unknown'])).toEqual(
      choiceOrder(answer, 0, ['a', 'b', 'b', 'c']),
    );
    expect(markItem(item, [response('a', 'b')]).steps[0]?.deductions).toEqual([
      { cause: 'misread', marks: 2 },
    ]);
  });

  it('marks unrepresentable unit-bearing values without interrupting a mock', () => {
    const item = makeItem({
      type: 'numeric',
      expr: '10 kN',
      check: '10000 N',
      unit: 'kN',
    });
    for (const raw of ['1e308', '1e308 s', '1e308 kN']) {
      expect(markItem(item, [response('a', raw)], { exam: true }).awarded).toBe(
        0,
      );
    }
  });

  it('combines the notation unit and precision deductions without a zero-mark event', () => {
    const item = makeItem({
      type: 'notation',
      expr: '10 m',
      check: '2 * (5 m)',
      unit: 'm',
      form: 'scientific',
      sigFigs: 3,
    });
    expect(
      markItem(item, [response('a', '1.0e1')], { exam: true }),
    ).toMatchObject({
      awarded: 1,
      steps: [
        {
          deductions: [
            { cause: 'rounding', marks: 0.5 },
            { cause: 'unit', marks: 0.5 },
          ],
        },
      ],
    });
  });

  it('keeps method marks and takes only the result deduction with three figures by default', () => {
    const item = instantiate(
      { ...tie, context: { ...sample, misconceptions: catalogue } },
      7,
    );
    const full = item.steps.map((step) =>
      response(
        step.id,
        step.answerSpec.type === 'numeric' &&
          step.expected !== null &&
          !Array.isArray(step.expected)
          ? formatQuantity(step.expected, {
              unit: step.answerSpec.unit,
              sigFigs: 5,
            })
          : null,
      ),
    );
    const result = markItem(item, full, { exam: true });
    expect(result.awarded).toBe(result.max);
    const bare = full.map((entry) => ({
      ...entry,
      raw:
        typeof entry.raw === 'string'
          ? (entry.raw.split(' ')[0] ?? null)
          : entry.raw,
    }));
    const marked = markItem(item, bare, { exam: true });
    expect(marked.awarded).toBe(marked.max - 1);
    expect(marked.steps.at(-1)?.deductions).toEqual([
      { cause: 'unit', marks: 1 },
    ]);
  });
});
