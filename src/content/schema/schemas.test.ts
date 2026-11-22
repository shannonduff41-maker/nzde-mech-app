import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  AnswerSpec,
  Books,
  Card,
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
import architecture from '../../../docs/ARCHITECTURE.md?raw';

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
  options: [
    { id: 'a', text: 'First' },
    { id: 'b', text: 'Second' },
  ],
  correct: ['a'],
};
const blank = { type: 'blank', accept: ['sample', 'Sample'] };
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
const selfMarkedStep = {
  ...step,
  id: 'explain',
  marks: 0.3,
  answer: {
    ...selfMarked,
    keyPoints: [
      { text: 'First point', marks: 0.1 },
      { text: 'Second point', marks: 0.2 },
    ],
  },
};
const nextStep = { ...step, id: 'second', followThrough: ['first'] };
const misconception = {
  id: 'mixed-units',
  expr: 'a',
  feedback: 'Check units.',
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

function examSections(
  paperCode: string,
  compulsoryMarks: readonly number[],
  optionalMarks: readonly number[],
) {
  return [...compulsoryMarks, ...optionalMarks].map((marks, index) => ({
    id: `Q${String(index + 1)}`,
    title: `Sample section ${String(index + 1)}`,
    marks,
    ...(index >= compulsoryMarks.length ? { compulsory: false } : {}),
    outcomes: [`${paperCode}.LO1`],
    parts: [
      {
        pool: [
          `${paperCode}.m01.t.sample-item`,
          `${paperCode}.m01.t.other-item`,
        ],
        marks,
      },
    ],
  }));
}

const examBlueprintFixtures = [
  {
    name: 'DE5302',
    paperCode: 'DE5302',
    compulsoryMarks: [],
    optionalMarks: [10, 10, 10, 10, 10, 10, 10, 10],
    chooseN: 7,
    totalMarks: 70,
  },
  {
    name: 'DE5301-2024',
    paperCode: 'DE5301',
    compulsoryMarks: [70],
    optionalMarks: [15, 15, 15],
    chooseN: 2,
    totalMarks: 100,
  },
  {
    name: 'DE6302',
    paperCode: 'DE6302',
    compulsoryMarks: [20],
    optionalMarks: [10, 10, 10, 10, 10, 10],
    chooseN: 5,
    totalMarks: 70,
  },
  {
    name: 'DE4101',
    paperCode: 'DE4101',
    compulsoryMarks: [10, 8, 7, 15, 10, 10, 10, 15, 8, 7],
    optionalMarks: [],
    chooseN: undefined,
    totalMarks: 100,
  },
];
const decimalChoiceBlueprint = {
  ...blueprint,
  rules: { ...blueprint.rules, answerAll: false, chooseN: 3 },
  sections: examSections(code, [0.2], [0.1, 0.1, 0.1, 0.1]),
  totalMarks: 0.5,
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
    expect(ExamBlueprint.parse(blueprint)).toEqual({
      ...blueprint,
      sections: [{ ...section, compulsory: true }],
    });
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

  it.each(['planned', 'in-development'])(
    'accepts outcome metadata before skills are authored for a %s paper',
    (status) => {
      const outcomes = [{ ...learningOutcome, skills: [] }];
      expect(Paper.parse({ ...paper, status, outcomes }).outcomes).toEqual(
        outcomes,
      );
    },
  );

  it('parses every answer variant with its own defaults and output type', () => {
    expect(AnswerSpec.parse(choice)).toEqual({ ...choice, multiple: false });
    const multipleChoice = { ...choice, multiple: true, correct: ['a', 'b'] };
    expect(AnswerSpec.parse(multipleChoice)).toEqual(multipleChoice);
    expect(AnswerSpec.parse(blank)).toEqual({
      ...blank,
      normalise: ['case', 'whitespace'],
    });
    expect(AnswerSpec.parse(order)).toEqual({ ...order, scoring: 'lcs' });
    for (const answer of [match, notation, hotspot, sketch, selfMarked]) {
      expect(AnswerSpec.parse(answer)).toEqual(answer);
    }
    expect(Step.parse(selfMarkedStep).marks).toBe(0.3);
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
    const part = section.parts[0];
    const sections = [
      {
        ...section,
        marks: 0.3,
        parts: [0.1, 0.2].map((marks) => ({ ...part, marks })),
      },
      { ...section, id: 'Q2', marks: 0.6, parts: [{ ...part, marks: 0.6 }] },
    ];
    expect(
      ExamBlueprint.parse({ ...blueprint, sections, totalMarks: 0.9 }).sections,
    ).toEqual(sections.map((entry) => ({ ...entry, compulsory: true })));
    expect(ExamBlueprint.parse(decimalChoiceBlueprint).totalMarks).toBe(0.5);
  });

  it.each(examBlueprintFixtures)(
    'parses the $name exam structure from CURRICULUM',
    ({ paperCode, compulsoryMarks, optionalMarks, chooseN, totalMarks }) => {
      const rules =
        chooseN === undefined
          ? blueprint.rules
          : { ...blueprint.rules, answerAll: false, chooseN };
      const parsed = ExamBlueprint.parse({
        ...blueprint,
        paper: paperCode,
        totalMarks,
        rules,
        sections: examSections(paperCode, compulsoryMarks, optionalMarks),
      });
      expect(parsed.rules).toEqual(rules);
      expect(parsed.durationMinutes).toBe(180);
      expect(parsed.readingMinutes).toBe(10);
      expect(parsed.totalMarks).toBe(totalMarks);
      const required = parsed.sections.filter((entry) => entry.compulsory);
      const optional = parsed.sections.filter((entry) => !entry.compulsory);
      expect(required.map(({ marks }) => marks)).toEqual(compulsoryMarks);
      expect(optional.map(({ marks }) => marks)).toEqual(optionalMarks);
      const attempted = [...required, ...optional.slice(0, chooseN ?? 0)];
      expect(attempted.reduce((total, { marks }) => total + marks, 0)).toBe(
        totalMarks,
      );
    },
  );

  it('accepts boundary values for reading time, choice count, study dates and rubric bands', () => {
    expect(
      ExamBlueprint.parse({
        ...blueprint,
        readingMinutes: blueprint.durationMinutes,
        rules: { ...blueprint.rules, answerAll: false, chooseN: 1 },
        sections: examSections(code, [], [5, 5]),
      }).rules.chooseN,
    ).toBe(1);
    expect(
      Paper.parse({ ...paper, plannedEnd: paper.plannedStart }).plannedEnd,
    ).toBe(paper.plannedStart);
    expect(
      Paper.parse({ ...paper, plannedStart: undefined, plannedEnd: '2026-12' })
        .plannedEnd,
    ).toBe('2026-12');
    const boundedBands = bands.map((band, index) =>
      index === 0 ? { ...band, minPercent: 100 } : band,
    );
    expect(SelfAssessmentRubric.parse({ bands: boundedBands }).bands).toEqual(
      boundedBands,
    );
  });

  it('parses the ARCHITECTURE §3.3 template as written', () => {
    const json =
      /### 3\.3 Example template[^\n]*\n[\s\S]*?```json\r?\n([\s\S]*?)\r?\n```/.exec(
        architecture,
      )?.[1];
    if (json === undefined)
      throw new Error('ARCHITECTURE §3.3 must contain its JSON example.');
    const documentedTemplate: unknown = JSON.parse(json);
    const parsed = QuestionTemplate.parse(documentedTemplate);
    expect(
      parsed.steps.map(({ id, followThrough }) => [id, followThrough]),
    ).toEqual([
      ['area', []],
      ['stress', ['area']],
      ['strain', ['stress']],
      ['ext', ['strain']],
    ]);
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
      /A checkpoint needs at least three items/,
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
      /List at least one correct option ID/,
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
      /"DE6101d" blueprint lists totalMarks as 6, but compulsory section marks \(5\) must sum to that total/,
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
      'whitespace-only constant source',
      Constants,
      {
        ...constants,
        values: { length: { ...constants.values.length, source: ' \t' } },
      },
      ['values', 'length', 'source'],
      /Cite a source for the constant/,
    ],
    [
      'whitespace-only table source',
      Constants,
      {
        ...constants,
        tables: { data: { ...constants.tables.data, source: ' ' } },
      },
      ['tables', 'data', 'source'],
      /Cite a source for the table/,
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
      ['bands', 1, 'minPercent'],
      /Band "Band 40" needs a lower minimum than "Band 0"/,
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

describe('document-level authoring rules', () => {
  const otherOutcome = `${code}.LO10`;
  const otherSkill = `${otherOutcome}.s01`;
  const otherModule = `${code}.m02`;
  const moduleLesson = moduleData.lessons[0];
  const firstPaper = programme.papers[0];

  it.each([
    [
      'one choice option',
      AnswerSpec,
      { ...choice, options: choice.options.slice(0, 1) },
      ['options'],
      'A choice answer needs at least two options.',
    ],
    [
      'duplicate option ID',
      QuestionTemplate,
      {
        ...question,
        steps: [
          {
            ...step,
            answer: {
              ...choice,
              options: [
                { id: 'a', text: 'First' },
                { id: 'a', text: 'Second' },
              ],
            },
          },
        ],
      },
      ['steps', 0, 'answer', 'options', 1, 'id'],
      'Choice option ID "a" is already used.',
    ],
    [
      'unknown correct option',
      AnswerSpec,
      { ...choice, correct: ['c'] },
      ['correct', 0],
      'Correct option ID "c" is missing from the choice options.',
    ],
    [
      'two correct IDs in default single choice',
      AnswerSpec,
      { ...choice, correct: ['a', 'b'] },
      ['correct'],
      'Single-choice answers need exactly one correct option ID. Found "a", "b".',
    ],
    [
      'duplicate accepted blank answer',
      AnswerSpec,
      { ...blank, accept: ['sample', 'sample'] },
      ['accept', 1],
      'Accepted blank answer "sample" is already listed.',
    ],
    [
      'duplicate ordering item',
      AnswerSpec,
      { ...order, items: ['first', 'first'] },
      ['items', 1],
      'Ordering item "first" is already listed.',
    ],
    [
      'duplicate left match key',
      AnswerSpec,
      {
        ...match,
        pairs: [
          ['first', 'a'],
          ['first', 'b'],
        ],
      },
      ['pairs', 1, 0],
      'Left match key "first" is already used.',
    ],
    [
      'duplicate right match value',
      AnswerSpec,
      {
        ...match,
        pairs: [
          ['first', 'a'],
          ['second', 'a'],
        ],
      },
      ['pairs', 1, 1],
      'Right match value "a" is already used.',
    ],
    [
      'hotspot without targets',
      AnswerSpec,
      { ...hotspot, targets: [] },
      ['targets'],
      'A hotspot answer needs at least one target.',
    ],
    [
      'duplicate hotspot target ID',
      AnswerSpec,
      {
        ...hotspot,
        targets: [...hotspot.targets, { id: 'a', label: 'Second' }],
      },
      ['targets', 1, 'id'],
      'Hotspot target ID "a" is already used.',
    ],
    [
      'self-marked key-point marks above the owning step marks',
      QuestionTemplate,
      { ...question, steps: [{ ...selfMarkedStep, marks: 0.2 }] },
      ['steps', 0, 'answer', 'keyPoints'],
      'Key-point marks for self-marked step "explain" must sum to its 0.2 marks.',
    ],
    [
      'self-marked key-point marks decimal near miss',
      Step,
      { ...selfMarkedStep, marks: 0.30000000000000004 },
      ['answer', 'keyPoints'],
      'Key-point marks for self-marked step "explain" must sum to its 0.30000000000000004 marks.',
    ],
    [
      'duplicate step',
      QuestionTemplate,
      { ...question, steps: [step, step] },
      ['steps', 1, 'id'],
      `Step ID "first" is already used in template "${template}".`,
    ],
    [
      'unknown follow-through step',
      QuestionTemplate,
      {
        ...question,
        steps: [step, { ...nextStep, followThrough: ['missing'] }],
      },
      ['steps', 1, 'followThrough', 0],
      'Step "second" follows through to "missing", which is not an earlier step.',
    ],
    [
      'forward follow-through step',
      QuestionTemplate,
      {
        ...question,
        steps: [{ ...step, followThrough: ['second'] }, nextStep],
      },
      ['steps', 0, 'followThrough', 0],
      'Step "first" follows through to "second", which is not an earlier step.',
    ],
    [
      'self follow-through step',
      QuestionTemplate,
      { ...question, steps: [{ ...step, followThrough: ['first'] }] },
      ['steps', 0, 'followThrough', 0],
      'Step "first" follows through to "first", which is not an earlier step.',
    ],
    [
      'template skill from an unlisted outcome',
      QuestionTemplate,
      { ...question, skills: [skill, otherSkill] },
      ['skills', 1],
      `Skill "${otherSkill}" belongs to "${otherOutcome}", which template "${template}" must list in outcomes to use this skill.`,
    ],
    [
      'duplicate misconception ID',
      Step,
      { ...step, misconceptions: [misconception, misconception] },
      ['misconceptions', 1, 'id'],
      'Misconception ID "mixed-units" is already used in step "first".',
    ],
    [
      'section part marks mismatch',
      ExamBlueprint,
      {
        ...blueprint,
        sections: [{ ...section, parts: [{ ...section.parts[0], marks: 3 }] }],
      },
      ['sections', 0, 'marks'],
      'Part marks for section "Q1" must sum to its 5 marks.',
    ],
    [
      'section part marks decimal near miss',
      ExamBlueprint,
      {
        ...blueprint,
        totalMarks: 0.30000000000000004,
        sections: [
          {
            ...section,
            marks: 0.30000000000000004,
            parts: [0.1, 0.2].map((marks) => ({ ...section.parts[0], marks })),
          },
        ],
      },
      ['sections', 0, 'marks'],
      'Part marks for section "Q1" must sum to its 0.30000000000000004 marks.',
    ],
    [
      'section with zero parts',
      ExamBlueprint,
      { ...blueprint, sections: [{ ...section, parts: [] }] },
      ['sections', 0, 'parts'],
      'Section "Q1" needs at least one part.',
    ],
    [
      'duplicate section ID',
      ExamBlueprint,
      { ...blueprint, totalMarks: 10, sections: [section, section] },
      ['sections', 1, 'id'],
      `Section ID "Q1" is already used in the "${code}" blueprint.`,
    ],
    [
      'chooseN with answerAll',
      ExamBlueprint,
      { ...blueprint, rules: { ...blueprint.rules, chooseN: 1 } },
      ['rules', 'chooseN'],
      `Remove chooseN (1) from the "${code}" blueprint when answerAll is true.`,
    ],
    [
      'non-compulsory section with answerAll',
      ExamBlueprint,
      { ...blueprint, sections: examSections(code, [], [5]) },
      ['sections', 0, 'compulsory'],
      `Section "Q1" (5 marks) in the "${code}" blueprint must be compulsory when answerAll is true.`,
    ],
    [
      'missing chooseN',
      ExamBlueprint,
      {
        ...blueprint,
        sections: examSections(code, [], [5, 5]),
        rules: {
          ...blueprint.rules,
          answerAll: false,
        },
      },
      ['rules', 'chooseN'],
      `Set chooseN in the "${code}" blueprint when answerAll is false (2 optional sections).`,
    ],
    [
      'choice exam without optional sections',
      ExamBlueprint,
      {
        ...blueprint,
        rules: { ...blueprint.rules, answerAll: false, chooseN: 1 },
      },
      ['sections'],
      `The "${code}" blueprint has 0 optional sections. Set compulsory to false on at least one section when answerAll is false.`,
    ],
    [
      'chooseN below one',
      ExamBlueprint,
      {
        ...decimalChoiceBlueprint,
        rules: { ...decimalChoiceBlueprint.rules, chooseN: 0 },
      },
      ['rules', 'chooseN'],
      `ChooseN (0) in the "${code}" blueprint must be a whole number of at least 1.`,
    ],
    [
      'fractional chooseN',
      ExamBlueprint,
      {
        ...decimalChoiceBlueprint,
        rules: { ...decimalChoiceBlueprint.rules, chooseN: 1.5 },
      },
      ['rules', 'chooseN'],
      `ChooseN (1.5) in the "${code}" blueprint must be a whole number of at least 1.`,
    ],
    [
      'chooseN equal to optional count',
      ExamBlueprint,
      {
        ...decimalChoiceBlueprint,
        rules: { ...decimalChoiceBlueprint.rules, chooseN: 4 },
      },
      ['rules', 'chooseN'],
      `ChooseN (4) in the "${code}" blueprint must be less than the optional section count (4). Use answerAll with compulsory sections to require every section.`,
    ],
    [
      'chooseN above optional count',
      ExamBlueprint,
      {
        ...decimalChoiceBlueprint,
        rules: { ...decimalChoiceBlueprint.rules, chooseN: 5 },
      },
      ['rules', 'chooseN'],
      `ChooseN (5) in the "${code}" blueprint must be less than the optional section count (4). Use answerAll with compulsory sections to require every section.`,
    ],
    [
      'unequal optional section marks',
      ExamBlueprint,
      {
        ...decimalChoiceBlueprint,
        sections: examSections(code, [0.2], [0.1, 0.1, 0.15, 0.1]),
      },
      ['sections', 3, 'marks'],
      `Optional section "Q4" in the "${code}" blueprint has 0.15 marks. It must match the 0.1 marks of optional section "Q2".`,
    ],
    [
      'choice exam total counts all offered marks',
      ExamBlueprint,
      { ...decimalChoiceBlueprint, totalMarks: 0.6 },
      ['totalMarks'],
      `The "${code}" blueprint lists totalMarks as 0.6, but compulsory section marks (0.2) plus 3 optional sections at 0.1 marks each must sum to that total.`,
    ],
    [
      'choice exam total decimal near miss',
      ExamBlueprint,
      { ...decimalChoiceBlueprint, totalMarks: 0.5000000000000001 },
      ['totalMarks'],
      `The "${code}" blueprint lists totalMarks as 0.5000000000000001, but compulsory section marks (0.2) plus 3 optional sections at 0.1 marks each must sum to that total.`,
    ],
    [
      'reading time above duration',
      ExamBlueprint,
      { ...blueprint, readingMinutes: 181 },
      ['readingMinutes'],
      `Reading time for the "${code}" blueprint must be at most 180 minutes.`,
    ],
    [
      'paper outcome from another paper',
      Paper,
      {
        ...paper,
        outcomes: [
          learningOutcome,
          {
            ...learningOutcome,
            id: 'DE4101.LO1',
            skills: [{ ...learningOutcome.skills[0], id: 'DE4101.LO1.s01' }],
          },
        ],
      },
      ['outcomes', 1, 'id'],
      `Outcome "DE4101.LO1" must belong to paper "${code}".`,
    ],
    [
      'paper skill from another outcome',
      Paper,
      {
        ...paper,
        outcomes: [
          {
            ...learningOutcome,
            skills: [{ ...learningOutcome.skills[0], id: otherSkill }],
          },
        ],
      },
      ['outcomes', 0, 'skills', 0, 'id'],
      `Skill "${otherSkill}" must belong to outcome "${outcome}".`,
    ],
    [
      'duplicate paper outcome ID',
      Paper,
      { ...paper, outcomes: [learningOutcome, learningOutcome] },
      ['outcomes', 1, 'id'],
      `Outcome ID "${outcome}" is already used in paper "${code}".`,
    ],
    [
      'duplicate outcome skill ID',
      Paper,
      {
        ...paper,
        outcomes: [
          {
            ...learningOutcome,
            skills: [...learningOutcome.skills, ...learningOutcome.skills],
          },
        ],
      },
      ['outcomes', 0, 'skills', 1, 'id'],
      `Skill ID "${skill}" is already used in outcome "${outcome}".`,
    ],
    [
      'assessment references an undeclared paper outcome',
      Paper,
      {
        ...paper,
        assessment: [{ ...assess, outcomes: [outcome, otherOutcome] }],
      },
      ['assessment', 0, 'outcomes', 1],
      `Assessment "Mock exam" references outcome "${otherOutcome}", which paper "${code}" does not list.`,
    ],
    [
      'module from another paper',
      Paper,
      { ...paper, modules: [module, 'DE4101.m01'] },
      ['modules', 1],
      `Module "DE4101.m01" must belong to paper "${code}".`,
    ],
    [
      'duplicate paper module ID',
      Paper,
      { ...paper, modules: [module, module] },
      ['modules', 1],
      `Module ID "${module}" is already listed in paper "${code}".`,
    ],
    [
      'paper ends before it starts',
      Paper,
      { ...paper, plannedEnd: '2026-10' },
      ['plannedEnd'],
      `Planned end for paper "${code}" must be in or after 2026-11.`,
    ],
    [
      'lesson from another module',
      Module,
      {
        ...moduleData,
        lessons: [{ ...moduleLesson, id: `${otherModule}.l01` }],
      },
      ['lessons', 0, 'id'],
      `Lesson "${otherModule}.l01" must belong to module "${module}".`,
    ],
    [
      'duplicate module lesson ID',
      Module,
      { ...moduleData, lessons: [moduleLesson, moduleLesson] },
      ['lessons', 1, 'id'],
      `Lesson ID "${lesson}" is already used in module "${module}".`,
    ],
    [
      'lesson skill missing from its module',
      Module,
      {
        ...moduleData,
        lessons: [{ ...moduleLesson, skills: [`${outcome}.s02`] }],
      },
      ['lessons', 0, 'skills', 0],
      `Lesson "${lesson}" lists skill "${outcome}.s02", which module "${module}" does not list.`,
    ],
    [
      'module skill from an unlisted outcome',
      Module,
      { ...moduleData, skills: [skill, otherSkill] },
      ['skills', 1],
      `Skill "${otherSkill}" belongs to "${otherOutcome}", which module "${module}" must list in outcomes to use this skill.`,
    ],
    [
      'duplicate card ID',
      Cards,
      [card, { ...templateCard, id: card.id }],
      [1, 'id'],
      `Card ID "${card.id}" is already used in this card list.`,
    ],
    [
      'card lesson from another module',
      Card,
      { ...card, lesson: `${otherModule}.l01` },
      ['lesson'],
      `Lesson "${otherModule}.l01" must belong to the same module as card "${card.id}".`,
    ],
    [
      'duplicate programme paper code',
      Programme,
      {
        ...programme,
        credits: 30,
        papers: [firstPaper, { ...firstPaper, order: 2 }],
      },
      ['papers', 1, 'code'],
      `Paper code "${code}" is already used in programme "${programme.code}".`,
    ],
    [
      'duplicate programme order',
      Programme,
      {
        ...programme,
        credits: 30,
        papers: [firstPaper, { ...firstPaper, code: 'DE4101' }],
      },
      ['papers', 1, 'order'],
      `Paper "DE4101" repeats order 1 in programme "${programme.code}".`,
    ],
    [
      'programme credits mismatch',
      Programme,
      { ...programme, credits: 240 },
      ['credits'],
      `Programme "${programme.code}" credits must equal the sum of its paper credits (15).`,
    ],
    [
      'duplicate rubric band label',
      SelfAssessmentRubric,
      {
        bands: bands.map((band, index) =>
          index === 1 ? { ...band, label: 'Band 80' } : band,
        ),
      },
      ['bands', 1, 'label'],
      'Rubric band label "Band 80" is already used.',
    ],
    [
      'top rubric band above 100',
      SelfAssessmentRubric,
      {
        bands: bands.map((band, index) =>
          index === 0 ? { ...band, minPercent: 101 } : band,
        ),
      },
      ['bands', 0, 'minPercent'],
      'Rubric band "Band 80" needs a minimum of at most 100%.',
    ],
    [
      'bottom rubric band above zero',
      SelfAssessmentRubric,
      {
        bands: bands.map((band, index) =>
          index === 4 ? { ...band, minPercent: 1 } : band,
        ),
      },
      ['bands', 4, 'minPercent'],
      'Lowest rubric band "Band 0" must start at 0%.',
    ],
    [
      'empty template outcomes',
      QuestionTemplate,
      { ...question, outcomes: [] },
      ['outcomes'],
      'List at least one learning outcome for the question template.',
    ],
    [
      'empty template skills',
      QuestionTemplate,
      { ...question, skills: [] },
      ['skills'],
      'List at least one skill for the question template.',
    ],
    [
      'empty template steps',
      QuestionTemplate,
      { ...question, steps: [] },
      ['steps'],
      'Add at least one step to the question template.',
    ],
    [
      'empty template citations',
      QuestionTemplate,
      { ...question, cite: [] },
      ['cite'],
      'Cite at least one source for the question template.',
    ],
    [
      'empty module outcomes',
      Module,
      { ...moduleData, outcomes: [] },
      ['outcomes'],
      'List at least one learning outcome for the module.',
    ],
    [
      'empty module skills',
      Module,
      { ...moduleData, skills: [] },
      ['skills'],
      'List at least one skill for the module.',
    ],
    [
      'empty module lessons',
      Module,
      { ...moduleData, lessons: [] },
      ['lessons'],
      'Add at least one lesson to the module.',
    ],
    [
      'empty lesson skills',
      LessonFrontmatter,
      { ...frontmatter, skills: [] },
      ['skills'],
      'List at least one skill for the lesson.',
    ],
    [
      'empty paper outcomes',
      Paper,
      { ...paper, outcomes: [] },
      ['outcomes'],
      'Add at least one learning outcome to the paper.',
    ],
    [
      'complete paper outcome has no skills',
      Paper,
      {
        ...paper,
        status: 'complete',
        outcomes: [{ ...learningOutcome, skills: [] }],
      },
      ['outcomes', 0, 'skills'],
      'Add at least one skill to the learning outcome.',
    ],
    [
      'empty glossary citations',
      Glossary,
      { sample: { term: 'Sample', definition: 'A fixture.', cite: [] } },
      ['sample', 'cite'],
      'List at least one source when adding citations to a glossary entry.',
    ],
    [
      'empty artefact outcomes',
      CaseFile,
      { ...caseFile, artefacts: [{ ...artefact, outcomes: [] }] },
      ['artefacts', 0, 'outcomes'],
      'List at least one learning outcome for the artefact.',
    ],
    [
      'empty artefact skills',
      CaseFile,
      { ...caseFile, artefacts: [{ ...artefact, skills: [] }] },
      ['artefacts', 0, 'skills'],
      'List at least one skill for the artefact.',
    ],
  ])(
    'rejects %s at the authoring field',
    (_name, schema, input, path, message) => {
      expect(schema.safeParse(input).error?.issues).toContainEqual(
        expect.objectContaining({ path, message }),
      );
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
    const examSchema = schemas.get('exam-blueprint.json');
    expect(examSchema).toMatchObject({
      properties: {
        totalMarks: {
          description:
            'The exact sum of compulsory section marks plus chooseN times the common optional section mark.',
        },
        rules: {
          properties: {
            answerAll: {
              description:
                'When true, every section is compulsory and chooseN is omitted.',
            },
            chooseN: {
              type: 'integer',
              minimum: 1,
              description:
                'Required when answerAll is false. Choose at least one and fewer than the number of optional sections.',
            },
          },
        },
        sections: {
          items: {
            properties: {
              compulsory: { type: 'boolean', default: true },
              parts: { minItems: 1 },
            },
          },
        },
      },
    });
    expect(examSchema).not.toHaveProperty(
      'properties.sections.items.required',
      expect.arrayContaining(['compulsory']),
    );
    expect(examSchema).not.toHaveProperty(
      'properties.rules.required',
      expect.arrayContaining(['chooseN']),
    );
    expect(schemas.get('self-assessment-rubric.json')).toMatchObject({
      properties: {
        bands: {
          minItems: 5,
          maxItems: 5,
          items: { properties: { minPercent: { minimum: 0, maximum: 100 } } },
        },
      },
    });
  });
});
