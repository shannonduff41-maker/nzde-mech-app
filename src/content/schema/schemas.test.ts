import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  AnswerSpec,
  Books,
  Cards,
  CaseFile,
  Cite,
  Constants,
  ExamBlueprint,
  Glossary,
  LearningOutcome,
  LessonFrontmatter,
  MasteryConfig,
  Misconceptions,
  Module,
  Paper,
  ParamSpec,
  Programme,
  QuestionTemplate,
  SelfAssessmentRubric,
  Step,
} from './index.ts';
import { contentJsonSchemas } from './json-schema.ts';
import settings from '../../../.vscode/settings.json';

const code = 'DE6101d';
const outcome = `${code}.LO1`;
const skill = `${outcome}.s01`;
const module = `${code}.m01`;
const lesson = `${module}.l01`;
const template = `${module}.t.sample-item`;
const citation = { book: 'sample-book', chapter: '1' };
const assess = {
  kind: 'exam',
  weightPercent: 100,
  label: 'Mock exam',
  outcomes: [outcome],
};
const learningOutcome = {
  id: outcome,
  text: 'Apply a method.',
  skills: [{ id: skill, text: 'Select a method.', bloom: 'apply' }],
};
const paper = {
  code,
  title: 'Schema sample',
  level: 6,
  credits: 15,
  status: 'in-development',
  order: 1,
  prerequisites: [],
  hasLab: false,
  assessment: [assess],
  outcomes: [learningOutcome],
  plannedStart: '2026-11',
  modules: [module],
  books: [citation.book],
};
const frontmatter = {
  id: lesson,
  title: 'Sample lesson',
  skills: [skill],
  minutes: 20,
};
const checkpointItem = { template, difficulty: 'exam', marks: 1.5 };
const moduleData = {
  id: module,
  title: 'Sample module',
  summary: 'A schema fixture.',
  outcomes: [outcome],
  skills: [skill],
  prerequisites: [`${code}.m02`],
  estimatedHours: 2,
  lessons: [{ ...frontmatter, file: 'l01-sample.mdx', templates: [template] }],
  checkpoint: {
    minutes: 10,
    items: [checkpointItem, checkpointItem, checkpointItem],
  },
};
const range = { kind: 'range', min: 1, max: 4, step: 1, unit: 'm' };
const numeric = { type: 'numeric', expr: 'a + a', check: '2 * a', unit: 'm' };
const choice = {
  type: 'choice',
  options: [{ id: 'a', text: 'First' }],
  correct: ['a'],
};
const blank = { type: 'blank', accept: ['sample'] };
const order = { type: 'order', items: ['first', 'second'] };
const match = {
  type: 'match',
  pairs: [
    ['first', 'a'],
    ['second', 'b'],
  ],
};
const notation = {
  ...numeric,
  type: 'notation',
  form: 'engineering',
  sigFigs: 3,
};
const hotspot = {
  type: 'hotspot',
  diagram: 'drawing/Sample',
  targets: [{ id: 'a', label: 'First' }],
};
const sketch = { type: 'grid-sketch', generator: 'sample' };
const selfMarked = {
  type: 'self-marked',
  modelAnswer: 'Sample.',
  keyPoints: [{ text: 'First point', marks: 1 }],
};
const step = {
  id: 'first',
  prompt: 'Enter the value.',
  marks: 1,
  answer: numeric,
  workedSolution: 'Add the two lengths.',
};
const question = {
  id: template,
  title: 'Sample item',
  outcomes: [outcome],
  skills: [skill],
  difficulty: 'exam',
  params: {
    a: range,
    tag: { kind: 'choice', values: [1, 'second'] },
    sample: { kind: 'table', table: 'data', keyColumn: 'label' },
  },
  stem: 'The value is {{a}}.',
  steps: [step],
  cite: [citation],
  goldenCases: 'fixtures/sample.golden.json',
  diagram: { component: 'drawing/Sample', props: { value: 'a' } },
};
const section = {
  id: 'Q1',
  title: 'Sample section',
  marks: 5,
  outcomes: [outcome],
  parts: [{ pool: [template, `${module}.t.other-item`], marks: 5 }],
};
const blueprint = {
  paper: code,
  durationMinutes: 180,
  readingMinutes: 10,
  totalMarks: 5,
  rules: {
    answerAll: true,
    closedBook: true,
    calculator: 'approved-scientific',
  },
  sections: [section],
  formulaSheet: 'formula-sheet.mdx',
};
const bands = [80, 65, 50, 40, 0].map((minPercent) => ({
  minPercent,
  label: `Band ${String(minPercent)}`,
  descriptor: 'Sample descriptor.',
}));
const rubric = { bands };
const artefact = {
  id: 'sample-artefact',
  title: 'Sample artefact',
  prompt: 'Write a practice email.',
  outcomes: [outcome],
  skills: [skill],
  autoChecks: [
    { kind: 'word-count', min: 10, max: 50 },
    { kind: 'section', heading: 'Introduction' },
    { kind: 'greeting' },
  ],
  rubric,
  exemplar: 'Sample exemplar.',
};
const caseFile = {
  id: 'sample-case',
  title: 'Sample case',
  fictional: true,
  brief: 'A fictional brief.',
  artefacts: [artefact],
};
const card = {
  id: `${module}.c.sample-term`,
  lesson,
  kind: 'concept',
  front: 'Sample prompt',
  back: 'Sample answer',
};
const templateCard = {
  id: `${module}.c.sample-review`,
  lesson,
  kind: 'template',
  template,
};
const books = {
  'sample-book': { title: 'Sample book', authors: ['Sample author'] },
};
const programme = {
  code: 'NZ261204',
  title: 'Schema sample',
  provider: 'Sample provider',
  credits: 15,
  papers: [
    {
      code,
      order: 1,
      credits: 15,
      prerequisites: [],
      creditPrerequisite: { minimumCredits: 105, minimumLevel: 4 },
    },
  ],
};
const mastery = {
  masteredPercent: 80,
  workingPercent: 70,
  checkpointPassPercent: 80,
  mockPassPercent: 65,
  mockSectionMinPercent: 40,
  requiredMocks: 2,
  examEvidenceMaxAgeDays: 30,
  evidenceLimit: 12,
  halfLifeDays: 21,
  difficultyWeights: { intro: 0.6, core: 0.85, exam: 1, stretch: 1.1 },
  lowestSkillMultiplier: 1.15,
  hintCreditMultiplier: 0.8,
  selfMarkedCreditCap: 0.6,
};
const constants = {
  values: { length: { value: 1, unit: 'm', source: 'Fixture source' } },
  tables: {
    data: {
      source: 'Fixture source',
      units: { length: 'm' },
      rows: [{ label: 'Sample', length: 1 }],
    },
  },
};

describe('valid content fixture', () => {
  it('parses each linked content document and applies authoring defaults', () => {
    expect(Paper.parse(paper)).toEqual(paper);
    expect(LessonFrontmatter.parse(frontmatter)).toEqual(frontmatter);
    expect(Module.parse(moduleData).checkpoint.passPercent).toBe(80);
    expect(Cite.parse(citation)).toEqual(citation);
    expect(ExamBlueprint.parse(blueprint)).toEqual(blueprint);
    expect(QuestionTemplate.parse(question)).toMatchObject({
      revision: 1,
      derived: {},
      constraints: [],
      calculator: true,
      steps: [
        {
          hint: [],
          followThrough: [],
          misconceptions: [],
          answer: { tolerance: { rel: 0.01 }, unitPenalty: 0.5 },
        },
      ],
    });
    expect(Books.parse(books)).toEqual(books);
    expect(Cards.parse([card, templateCard])).toEqual([card, templateCard]);
    expect(CaseFile.parse(caseFile)).toEqual(caseFile);
    expect(Programme.parse(programme)).toEqual(programme);
    expect(MasteryConfig.parse(mastery)).toEqual(mastery);
    expect(Constants.parse(constants)).toEqual(constants);
    const glossary = {
      sample: {
        term: 'Sample term',
        definition: 'A fixture definition',
        cite: [citation],
      },
    };
    expect(Glossary.parse(glossary)).toEqual(glossary);
    const misconceptions = {
      'sample-error': { description: 'A fixture mistake', fixLesson: lesson },
    };
    expect(Misconceptions.parse(misconceptions)).toEqual(misconceptions);
  });

  it('parses every answer variant with its own defaults and output type', () => {
    expect(AnswerSpec.parse(choice)).toEqual({ ...choice, multiple: false });
    expect(AnswerSpec.parse(blank)).toEqual({
      ...blank,
      normalise: ['case', 'whitespace'],
    });
    expect(AnswerSpec.parse(order)).toEqual({ ...order, scoring: 'lcs' });
    for (const answer of [match, notation, hotspot, sketch, selfMarked]) {
      expect(AnswerSpec.parse(answer)).toEqual(answer);
    }
    const parsed = QuestionTemplate.parse(question);
    expectTypeOf(parsed).toEqualTypeOf<QuestionTemplate>();
    expectTypeOf(parsed.revision).toEqualTypeOf<number>();
    expectTypeOf<
      Extract<AnswerSpec, { type: 'numeric' }>['check']
    >().toEqualTypeOf<string>();
  });

  it('accepts exact decimal assessment and blueprint totals', () => {
    const assessment = [0.1, 0.2, 99.7].map((weightPercent) => ({
      ...assess,
      weightPercent,
    }));
    expect(Paper.safeParse({ ...paper, assessment }).success).toBe(true);
    const sections = [0.1, 0.2].map((marks) => ({ ...section, marks }));
    expect(
      ExamBlueprint.safeParse({ ...blueprint, sections, totalMarks: 0.3 })
        .success,
    ).toBe(true);
  });
});

describe('invalid content fixtures', () => {
  it.each([
    [
      'paper code',
      Paper,
      { ...paper, code: 'DE6101D' },
      ['code'],
      /Expected an ID like DE4101 or DE6101d/,
    ],
    ['paper credit count', Paper, { ...paper, credits: 14 }, ['credits'], /15/],
    [
      'paper planned month',
      Paper,
      { ...paper, plannedStart: '2026-13' },
      ['plannedStart'],
      /YYYY-MM/,
    ],
    [
      'paper prerequisite ID',
      Paper,
      { ...paper, prerequisites: ['NZ261204'] },
      ['prerequisites', 0],
      /DE6101d/,
    ],
    [
      'assessment weight under 100',
      Paper,
      { ...paper, assessment: [{ ...assess, weightPercent: 99 }] },
      ['assessment'],
      /Assessment weights must sum to 100/,
    ],
    [
      'assessment weight over 100',
      Paper,
      { ...paper, assessment: [assess, { ...assess, weightPercent: 1 }] },
      ['assessment'],
      /Assessment weights must sum to 100/,
    ],
    [
      'assessment weight off by a decimal',
      Paper,
      {
        ...paper,
        assessment: [{ ...assess, weightPercent: 99.99999999999999 }],
      },
      ['assessment'],
      /Assessment weights must sum to 100/,
    ],
    [
      'negative assessment weight',
      Paper,
      { ...paper, assessment: [{ ...assess, weightPercent: -1 }] },
      ['assessment', 0, 'weightPercent'],
      />=0/,
    ],
    [
      'outcome ID',
      LearningOutcome,
      { ...learningOutcome, id: `${code}.lo1` },
      ['id'],
      /DE4101\.LO2/,
    ],
    [
      'skill ID',
      LearningOutcome,
      {
        ...learningOutcome,
        skills: [{ ...learningOutcome.skills[0], id: `${outcome}.s1` }],
      },
      ['skills', 0, 'id'],
      /DE4101\.LO2\.s03/,
    ],
    [
      'unknown Bloom level',
      LearningOutcome,
      {
        ...learningOutcome,
        skills: [{ ...learningOutcome.skills[0], bloom: 'analyze' }],
      },
      ['skills', 0, 'bloom'],
      /analyse/,
    ],
    [
      'module ID',
      Module,
      { ...moduleData, id: `${code}.m1` },
      ['id'],
      /DE4101\.m05/,
    ],
    [
      'missing checkpoint items',
      Module,
      { ...moduleData, checkpoint: { minutes: 10, items: [checkpointItem] } },
      ['checkpoint', 'items'],
      />=3/,
    ],
    [
      'lesson ID',
      LessonFrontmatter,
      { ...frontmatter, id: `${module}.l1` },
      ['id'],
      /DE4101\.m05\.l02/,
    ],
    [
      'lesson duration',
      LessonFrontmatter,
      { ...frontmatter, minutes: 41 },
      ['minutes'],
      /<=40/,
    ],
    ['citation ID', Cite, { book: 'Sample Book' }, ['book'], /bird-sme/],
    [
      'template ID',
      QuestionTemplate,
      { ...question, id: `${module}.t.SampleItem` },
      ['id'],
      /tie-bar-extension/,
    ],
    [
      'template difficulty',
      QuestionTemplate,
      { ...question, difficulty: 'advanced' },
      ['difficulty'],
      /intro.*core.*exam.*stretch/,
    ],
    [
      'nested range order',
      QuestionTemplate,
      { ...question, params: { a: { ...range, max: 0 } } },
      ['params', 'a', 'max'],
      /Range maximum must be at least the minimum/,
    ],
    ['range step', ParamSpec, { ...range, step: 0 }, ['step'], />0/],
    [
      'empty parameter choice',
      ParamSpec,
      { kind: 'choice', values: [] },
      ['values'],
      />=1/,
    ],
    [
      'table key column',
      ParamSpec,
      { kind: 'table', table: 'data' },
      ['keyColumn'],
      /expected string/,
    ],
    [
      'parameter discriminator',
      ParamSpec,
      { kind: 'normal' },
      ['kind'],
      /range, choice or table/,
    ],
    [
      'numeric independent check',
      Step,
      { ...step, answer: { ...numeric, check: undefined } },
      ['answer', 'check'],
      /expected string/,
    ],
    [
      'numeric negative tolerance',
      AnswerSpec,
      { ...numeric, tolerance: { rel: -0.01 } },
      ['tolerance', 'rel'],
      />=0/,
    ],
    [
      'choice requires a correct answer',
      AnswerSpec,
      { ...choice, correct: [] },
      ['correct'],
      />=1/,
    ],
    [
      'blank normaliser',
      AnswerSpec,
      { ...blank, normalise: ['unknown'] },
      ['normalise', 0],
      /whitespace/,
    ],
    [
      'order requires two items',
      AnswerSpec,
      { ...order, items: ['first'] },
      ['items'],
      />=2/,
    ],
    [
      'match requires complete pairs',
      AnswerSpec,
      { ...match, pairs: [['first'], ['second', 'b']] },
      ['pairs', 0],
      />=2/,
    ],
    [
      'notation independent check',
      AnswerSpec,
      { ...notation, check: undefined },
      ['check'],
      /expected string/,
    ],
    [
      'hotspot target label',
      AnswerSpec,
      { ...hotspot, targets: [{ id: 'a' }] },
      ['targets', 0, 'label'],
      /expected string/,
    ],
    [
      'grid-sketch generator',
      AnswerSpec,
      { type: 'grid-sketch' },
      ['generator'],
      /expected string/,
    ],
    [
      'self-marked marks',
      AnswerSpec,
      { ...selfMarked, keyPoints: [{ text: 'First point', marks: 0 }] },
      ['keyPoints', 0, 'marks'],
      />0/,
    ],
    [
      'answer discriminator',
      AnswerSpec,
      { type: 'number' },
      ['type'],
      /supported answer type/,
    ],
    [
      'step hint count',
      Step,
      { ...step, hint: ['1', '2', '3', '4', '5'] },
      ['hint'],
      /<=4/,
    ],
    [
      'blueprint total mismatch',
      ExamBlueprint,
      { ...blueprint, totalMarks: 6 },
      ['totalMarks'],
      /Blueprint section marks must sum to totalMarks/,
    ],
    [
      'blueprint pool size',
      ExamBlueprint,
      {
        ...blueprint,
        sections: [{ ...section, parts: [{ pool: [template], marks: 5 }] }],
      },
      ['sections', 0, 'parts', 0, 'pool'],
      />=2/,
    ],
    [
      'card ID',
      Cards,
      [{ ...card, id: `${module}.t.sample-term` }],
      [0, 'id'],
      /youngs-modulus-def/,
    ],
    [
      'template card reference ID',
      Cards,
      [{ ...templateCard, template: lesson }],
      [0, 'template'],
      /tie-bar-extension/,
    ],
    [
      'bibliography authors',
      Books,
      { 'sample-book': { title: 'Sample book', authors: [] } },
      ['sample-book', 'authors'],
      />=1/,
    ],
    [
      'programme paper code',
      Programme,
      { ...programme, papers: [{ ...programme.papers[0], code: 'DE601' }] },
      ['papers', 0, 'code'],
      /DE6101d/,
    ],
    [
      'mastery credit cap',
      MasteryConfig,
      { ...mastery, selfMarkedCreditCap: 1.1 },
      ['selfMarkedCreditCap'],
      /<=1/,
    ],
    [
      'misconception lesson',
      Misconceptions,
      {
        'sample-error': {
          description: 'A fixture mistake',
          fixLesson: template,
        },
      },
      ['sample-error', 'fixLesson'],
      /DE4101\.m05\.l02/,
    ],
    [
      'glossary definition',
      Glossary,
      { sample: { term: 'Sample term', definition: '' } },
      ['sample', 'definition'],
      /non-empty/,
    ],
    [
      'constant source',
      Constants,
      { ...constants, values: { length: { value: 1, unit: 'm' } } },
      ['values', 'length', 'source'],
      /expected string/,
    ],
    [
      'case fiction flag',
      CaseFile,
      { ...caseFile, fictional: false },
      ['fictional'],
      /true/,
    ],
    [
      'artefact word-count bounds',
      CaseFile,
      {
        ...caseFile,
        artefacts: [
          {
            ...artefact,
            autoChecks: [{ kind: 'word-count', min: 60, max: 50 }],
          },
        ],
      },
      ['artefacts', 0, 'autoChecks', 0, 'max'],
      /Maximum word count must be at least the minimum/,
    ],
    [
      'rubric band count',
      SelfAssessmentRubric,
      { bands: bands.slice(1) },
      ['bands'],
      /exactly five bands/,
    ],
    [
      'rubric band order',
      SelfAssessmentRubric,
      { bands: [...bands].reverse() },
      ['bands'],
      /must decrease/,
    ],
  ])(
    'rejects %s with the precise field path and diagnostic',
    (_name, schema, input, path, message) => {
      const result = schema.safeParse(input);
      const issue = result.error?.issues.find((issue) =>
        message.test(issue.message),
      );
      expect(issue?.path).toEqual(path);
    },
  );
});

describe('JSON Schema export', () => {
  it('exports authoring shapes and resolves every VS Code mapping to a generated file', () => {
    const schemas = new Map(
      contentJsonSchemas().map(({ fileName, schema }) => [fileName, schema]),
    );
    for (const mapping of settings['json.schemas']) {
      const fileName = mapping.url.replace('./reports/schema/', '');
      expect(schemas.get(fileName)).toMatchObject({
        $schema: 'https://json-schema.org/draft/2020-12/schema',
      });
    }
    const templateSchema = schemas.get('question-template.json');
    expect(templateSchema?.required).toContain('id');
    expect(templateSchema?.required).not.toContain('calculator');
    expect(templateSchema).toHaveProperty(
      'properties.calculator.default',
      true,
    );
    expect(templateSchema).toHaveProperty('properties.id.pattern');
    expect(schemas.get('paper.json')).toMatchObject({
      properties: {
        assessment: { description: 'Assessment weights must sum to 100.' },
      },
    });
    expect(schemas.get('exam-blueprint.json')).toMatchObject({
      properties: {
        totalMarks: {
          description: 'The sum of all section marks must equal totalMarks.',
        },
      },
    });
    expect(schemas.get('self-assessment-rubric.json')).toMatchObject({
      properties: { bands: { minItems: 5, maxItems: 5 } },
    });
  });
});
