// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { studyAccess } from './access.ts';
import { mockAssessment } from './assessments.ts';
import {
  gateGraph,
  passesPaperAssessment,
  prerequisiteCycle,
  prerequisiteProblem,
  unlockState,
} from './gates.ts';
import { isMastered, outcomeScore, skillScore } from './scores.ts';
import policy from '../../../content/_shared/mastery.json';
import { MasteryConfig } from '../../content/schema/shared.ts';

import type {
  GateCatalogue,
  GatePaper,
  GateModule,
  StudyEvidence,
} from './gates.ts';
import type { Checkpoint, MasteryEvidence, Outcome } from './scores.ts';

const cfg = MasteryConfig.parse(policy);
const now = new Date('2026-11-27T00:00:00.000Z');
const day = 86_400_000;
const ago = (days: number) => new Date(+now - days * day).toISOString();
const id = 'P.LO1';
const lo = { id, skills: [{ id: 'a' }] };
const result = (
  credit = 1,
  days = 0,
  patch: Partial<MasteryEvidence> = {},
): MasteryEvidence => ({
  loId: id,
  templateId: 'P.m01.t.check',
  timed: false,
  skillId: 'a',
  difficulty: 'exam',
  scoreFraction: credit,
  masteryCredit: credit,
  at: ago(days),
  ...patch,
});
const check = (percent = 80, days = 0, moduleId = 'P.m01'): Checkpoint => ({
  moduleId,
  percent,
  at: ago(days),
});

describe('skill scores', () => {
  test.each([
    ['intro', 1, 0.6],
    ['core', 1, 0.85],
    ['exam', 1, 1],
    ['stretch', 1, 1],
    ['intro', 0.5, 0.3],
    ['core', 0.5, 0.425],
    ['exam', 0.5, 0.5],
    ['stretch', 0.5, 0.55],
    ['stretch', 0.95, 1],
    ['exam', 0.6, 0.6],
    ['exam', 0.4096, 0.4096],
  ] satisfies [MasteryEvidence['difficulty'], number, number][])(
    '%s with credit %d yields %d',
    (difficulty, credit, expected) => {
      expect(
        skillScore('a', [result(credit, 0, { difficulty })], now, cfg),
      ).toBeCloseTo(expected, 12);
    },
  );

  test.each([
    [0, 1 / 2],
    [21, 2 / 3],
    [42, 4 / 5],
    [63, 8 / 9],
  ])('a zero score %d days old yields %d', (days, expected) => {
    expect(skillScore('a', [result(0, days), result()], now, cfg)).toBeCloseTo(
      expected,
      12,
    );
  });

  test.each([
    ['empty', [], 0],
    ['other skill', [result(1, 0, { skillId: 'b' })], 0],
    ['future', [result(1, -1)], 0],
    ['very old', [result(1, 20000)], 1],
    [
      'thirteenth item',
      [result(1, 13), ...Array.from({ length: 12 }, (_, i) => result(0, i))],
      0,
    ],
    ['same timestamp order', [result(0), result(1)], 1],
    [
      'full raw marks with revealed solution',
      [result(0, 0, { scoreFraction: 1 })],
      0,
    ],
  ] satisfies [string, MasteryEvidence[], number][])(
    '%s',
    (_, evidence, expected) => {
      const config = {
        ...cfg,
        evidenceLimit: _ === 'same timestamp order' ? 1 : cfg.evidenceLimit,
      };
      expect(skillScore('a', evidence, now, config)).toBe(expected);
    },
  );
});

describe('learning outcome score', () => {
  const two = { id, skills: [{ id: 'a' }, { id: 'b' }] };
  test.each([
    [0, 0, 0],
    [1, 0, 0],
    [0.9, 0.8, 85],
    [0.6, 1, 69],
    [0.7, 0.7, 70],
    [1, 1, 100],
    [0.9, 0.9, 90],
    [0.2, 0.4, 23],
  ])('skill scores %d and %d yield %d percent', (a, b, expected) => {
    expect(
      outcomeScore(two, [result(a), result(b, 0, { skillId: 'b' })], now, cfg),
    ).toBeCloseTo(expected, 12);
  });
  test('empty outcomes score zero', () => {
    expect(outcomeScore({ ...lo, skills: [] }, [result()], now, cfg)).toBe(0);
  });
  test('ignores evidence tagged for a different outcome', () => {
    expect(outcomeScore(lo, [result(1, 0, { loId: 'other' })], now, cfg)).toBe(
      0,
    );
  });
});

describe('mastered outcomes', () => {
  const covered = { ...lo, checkpointModules: ['P.m01', 'P.m02'] };
  const lowAndRecent = (score: number) => [result(2 * score - 1), result()];
  test.each([
    ['79%', lowAndRecent(0.79), [check()], false],
    ['80%', lowAndRecent(0.8), [check()], true],
    ['79% checkpoint', [result()], [check(79)], false],
    ['80% checkpoint', [result()], [check(80)], true],
    [
      'latest checkpoint fails',
      [result()],
      [check(85, 2), check(79, 1, 'P.m02')],
      false,
    ],
    [
      'latest checkpoint passes',
      [result()],
      [check(79, 2), check(80, 1, 'P.m02')],
      true,
    ],
    ['31-day-old exam', [result(1, 31)], [check()], false],
    ['30-day-old exam', [result(1, 30)], [check()], true],
    ['future exam', [result(1, -1)], [check()], false],
    ['future checkpoint', [result()], [check(90, -1)], false],
    ['no checkpoint', [result()], [], false],
    ['unrelated checkpoint', [result()], [check(100, 0, 'P.m03')], false],
    [
      'hinted full marks',
      [result(0.8, 0, { scoreFraction: 1 })],
      [check()],
      false,
    ],
    [
      'self-marked full marks',
      [result(0.6, 0, { scoreFraction: 1 })],
      [check()],
      false,
    ],
    [
      'perfect core work',
      [result(1, 0, { difficulty: 'core' })],
      [check()],
      false,
    ],
    [
      'perfect stretch work',
      [result(1, 0, { difficulty: 'stretch' })],
      [check()],
      true,
    ],
    ['partial exam marks', [result(0.99)], [check()], false],
    [
      'multiple full marks with a single recent exam',
      [result(1, 31), result()],
      [check()],
      true,
    ],
    ['no evidence', [], [check()], false],
  ] satisfies [string, MasteryEvidence[], Checkpoint[], boolean][])(
    '%s',
    (_, evidence, checkpoints, expected) => {
      expect(isMastered(covered, evidence, checkpoints, now, cfg)).toBe(
        expected,
      );
    },
  );
  test.each([
    [{ ...covered, skills: [] }, false],
    [{ ...covered, skills: [{ id: 'a' }, { id: 'b' }] }, false],
    [covered, true],
  ] satisfies [Outcome, boolean][])(
    'requires evidence on every authored skill',
    (outcome, expected) => {
      expect(isMastered(outcome, [result()], [check()], now, cfg)).toBe(
        expected,
      );
    },
  );
});

function paper(code: string, patch: Partial<GatePaper> = {}): GatePaper {
  return {
    code,
    title: code,
    credits: 15,
    level: 4,
    status: 'complete',
    prerequisites: [],
    modules: [],
    outcomes: [],
    hasLab: false,
    assessment: [{ kind: 'internal' }],
    ...patch,
  };
}
function module(
  id: string,
  prerequisites: string[] = [],
  skills = ['a'],
): GateModule {
  return {
    id,
    title: id,
    prerequisites,
    outcomes: [lo.id],
    skills,
    lessons: [{ id: id + '.l01', skills }],
  };
}

describe('programme gates', () => {
  const catalogue: GateCatalogue = {
    papers: [
      paper('P', { modules: ['P.m01', 'P.m02'], outcomes: [lo] }),
      paper('Q', { prerequisites: ['P'], level: 5 }),
      paper('R', { prerequisites: ['P'], level: 3 }),
      paper('S'),
    ],
    modules: [module('P.m01'), module('P.m02', ['P.m01'])],
    creditRequirements: [
      {
        code: 'S',
        creditPrerequisite: { minimumCredits: 30, minimumLevel: 4 },
      },
    ],
  };
  const evaluate = (study: Partial<StudyEvidence> = {}) =>
    unlockState(
      gateGraph(catalogue),
      {
        evidence: [],
        checkpoints: [],
        officialPasses: new Set(),
        progress: [],
        ...study,
      },
      now,
      cfg,
    );
  test.each([
    [69, 80, 'locked'],
    [70, 80, 'available'],
    [71, 80, 'available'],
    [70, 79, 'locked'],
    [100, 0, 'locked'],
    [100, 100, 'available'],
  ])('working %d with a checkpoint of %d is %s', (score, percent, status) => {
    expect(
      evaluate({
        evidence: [result(score / 100)],
        checkpoints: [check(percent)],
      }).state('P.m02').status,
    ).toBe(status);
  });
  test.each([
    [[], 'locked'],
    [['P'], 'available'],
    [['Q'], 'available'],
  ] satisfies [string[], string][])(
    'official results %j for Q',
    (passes, status) => {
      expect(
        evaluate({ officialPasses: new Set(passes) }).state('Q').status,
      ).toBe(status);
    },
  );
  test.each([
    [[], 'locked', 0],
    [['P'], 'locked', 15],
    [['P', 'Q'], 'available', 30],
    [['P', 'R'], 'locked', 15],
    [['P', 'unknown'], 'locked', 15],
    [['Q', 'R'], 'locked', 15],
    [['S'], 'available', 0],
  ] satisfies [string[], string, number][])(
    'eligible credits for %j',
    (official, status, credits) => {
      const gate = evaluate({ officialPasses: new Set(official) }).state('S');
      expect(gate.status).toBe(status);
      if (status === 'locked')
        expect(gate.reasons.join(' ')).toContain(
          `You have ${String(credits)}.`,
        );
    },
  );
  test('inherits specific reasons from its module on a direct lesson link', () => {
    const state = evaluate().state;
    expect(state('P.m02.l01')).toEqual(state('P.m02'));
    expect(state('P.m02.l01').reasons).toEqual([
      'Reach 70% on LO1 in P.m01.',
      'Pass the P.m01 checkpoint with at least 80%.',
    ]);
  });
  test('study ahead retains the reasons and enables access only when enabled', () => {
    expect(studyAccess(evaluate().state('Q'), false)).toMatchObject({
      blocked: true,
      ahead: false,
    });
    expect(studyAccess(evaluate().state('Q'), true)).toMatchObject({
      blocked: false,
      ahead: true,
    });
    expect(studyAccess(evaluate().state('P'), true)).toMatchObject({
      blocked: false,
      ahead: false,
    });
  });
  test('tracks opened and completed lessons', () => {
    const opened = { lessonId: 'P.m01.l01', opened: ago(1) };
    expect(evaluate({ progress: [opened] }).state(opened.lessonId).status).toBe(
      'in-progress',
    );
    expect(
      evaluate({ progress: [{ ...opened, completed: ago(0) }] }).state(
        opened.lessonId,
      ).status,
    ).toBe('mastered');
    expect(evaluate({ progress: [opened] }).state('P').status).toBe(
      'in-progress',
    );
  });
  test('never uses ahead evidence to unlock its own source', () => {
    const evidence = [
      { ...result(), templateId: 'P.m02.t.check', ahead: true },
    ];
    const locked = evaluate({ evidence, checkpoints: [check()] });
    expect(locked.state('P.m02').status).toBe('locked');
    expect(locked.evidence).toEqual([]);
    const unlocked = evaluate({
      evidence: [...evidence, result(0.7)],
      checkpoints: [check()],
    });
    expect(unlocked.state('P.m02').status).toBe('in-progress');
    expect(unlocked.evidence).toHaveLength(2);
  });
  test('releases a study-ahead checkpoint after its module opens', () => {
    const graph = gateGraph({
      papers: [
        paper('P', { modules: ['P.m01', 'P.m02', 'P.m03'], outcomes: [lo] }),
      ],
      modules: [module('P.m01'), module('P.m02', ['P.m01']), module('P.m03')],
    });
    const evidence = [result(1)];
    const ahead = { ...check(90, 0, 'P.m02'), ahead: true };
    const study = { evidence, officialPasses: new Set<string>(), progress: [] };
    expect(
      unlockState(graph, { ...study, checkpoints: [ahead] }, now, cfg).state(
        'P.m03',
      ).status,
    ).toBe('locked');
    expect(
      unlockState(
        graph,
        { ...study, checkpoints: [check(), ahead] },
        now,
        cfg,
      ).state('P.m03').status,
    ).toBe('available');
  });

  test('withholds ahead evidence after an official pass is withdrawn', () => {
    const evidence = [result(1, 0, { templateId: 'Q.m01.t.practice' })].map(
      (event) => ({ ...event, ahead: true }),
    );
    const graph = gateGraph({
      ...catalogue,
      papers: catalogue.papers.map((entry) =>
        entry.code === 'Q' ? { ...entry, modules: ['Q.m01'] } : entry,
      ),
      modules: [...catalogue.modules, module('Q.m01')],
    });
    const study = { evidence, checkpoints: [], progress: [] };
    expect(
      unlockState(graph, { ...study, officialPasses: new Set(['P']) }, now, cfg)
        .evidence,
    ).toEqual(evidence);
    expect(
      unlockState(graph, { ...study, officialPasses: new Set() }, now, cfg)
        .evidence,
    ).toEqual([]);
  });
  test('a 31-day-old exam puts previous mastery into needs refresh while the gate remains open', () => {
    const data = evaluate({
      evidence: [result(1, 31)],
      checkpoints: [check(80, 31)],
    });
    expect(data.outcomes.get(id)).toBe('needs-refresh');
    expect(data.state('P.m01').status).toBe('needs-refresh');
    expect(data.state('P.m02').status).toBe('available');
  });
  test('an objective-pass cap override cannot turn self-assessment into objective exam evidence', () => {
    expect(
      isMastered(
        { ...lo, checkpointModules: ['P.m01'] },
        [result(1, 0, { unaidedCorrect: false })],
        [check()],
        now,
        cfg,
      ),
    ).toBe(false);
  });
  test('holds shared-template work until its practice scope opens', () => {
    const evidence = [
      {
        ...result(),
        templateId: 'P.m01.t.check',
        ahead: true,
        aheadFrom: 'P.m02',
      },
    ];
    expect(evaluate({ evidence }).evidence).toEqual([]);
  });
  test('a working prerequisite stays open after newer mistakes', () => {
    const evidence = [
      result(1, 30),
      ...Array.from({ length: 12 }, (_, i) => result(0, i)),
    ];
    expect(
      evaluate({ evidence, checkpoints: [check(80, 30)] }).state('P.m02')
        .status,
    ).toBe('available');
    expect(
      evaluate({ evidence, checkpoints: [check(80, 30)] }).state('P.m01')
        .status,
    ).toBe('needs-refresh');
  });
  test('paper mastery opens named requirements and counts towards the credit gate', () => {
    const data = evaluate({
      evidence: [result()],
      checkpoints: [check(80, 0, 'P.m02')],
      assessments: new Map([['P', { studioComplete: true }]]),
      officialPasses: new Set(['Q']),
    });
    expect(data.state('P').status).toBe('mastered');
    expect(data.state('R').status).toBe('available');
    expect(data.state('S').status).toBe('available');
  });
  test('planned content cannot award app mastery', () => {
    const graph = gateGraph({
      ...catalogue,
      papers: catalogue.papers.map((p) => ({ ...p, status: 'planned' })),
    });
    expect(
      unlockState(
        graph,
        {
          evidence: [result()],
          checkpoints: [check()],
          officialPasses: new Set(),
          progress: [],
          assessments: new Map([['P', { studioComplete: true }]]),
        },
        now,
        cfg,
      ).state('Q').status,
    ).toBe('locked');
  });
});

describe('paper assessments', () => {
  const exam = paper('P', { assessment: [{ kind: 'exam' }] });
  const first = { id: 'a', percent: 65, sections: [40, 90] };
  const second = { id: 'b', percent: 65, sections: [40] };
  test.each([
    ['one result', [first], false],
    ['two different mocks at the thresholds', [first, second], true],
    ['retaking the same mock', [first, first], false],
    [
      'a score below the total threshold',
      [first, { ...second, percent: 64 }],
      false,
    ],
    [
      'a score below the section threshold',
      [first, { ...second, sections: [39, 100] }],
      false,
    ],
    ['missing section scores', [first, { ...second, sections: [] }], false],
    [
      'using a passing retry alongside a different mock',
      [{ ...first, percent: 45 }, first, second],
      true,
    ],
    ['no mocks', [], false],
  ] satisfies [string, (typeof first)[], boolean][])(
    '%s',
    (_, mocks, expected) => {
      expect(passesPaperAssessment(exam, { mocks }, cfg)).toBe(expected);
    },
  );
  test('requires lab preparation for lab papers', () => {
    const lab = { ...exam, hasLab: true };
    const mocks = [first, second];
    expect(passesPaperAssessment(lab, { mocks }, cfg)).toBe(false);
    expect(passesPaperAssessment(lab, { mocks, labComplete: true }, cfg)).toBe(
      true,
    );
  });
  test('requires the studio completion result on an internal paper', () => {
    const internal = paper('P');
    expect(
      passesPaperAssessment(internal, { mocks: [first, second] }, cfg),
    ).toBe(false);
    expect(passesPaperAssessment(internal, { studioComplete: true }, cfg)).toBe(
      true,
    );
    expect(passesPaperAssessment(internal, undefined, cfg)).toBe(false);
  });
});

describe('prerequisite cycles', () => {
  test.each([
    [[], undefined],
    [[['a', ['a']]], ['a', 'a']],
    [
      [
        ['a', ['b']],
        ['b', ['a']],
      ],
      ['a', 'b', 'a'],
    ],
    [
      [
        ['a', ['b']],
        ['b', ['c']],
        ['c', ['b']],
      ],
      ['b', 'c', 'b'],
    ],
    [
      [
        ['a', ['b', 'c']],
        ['b', ['c']],
        ['c', []],
      ],
      undefined,
    ],
    [[['a', ['missing']]], undefined],
  ] satisfies [[string, string[]][], string[] | undefined][])(
    '%j',
    (edges, expected) => {
      expect(prerequisiteCycle(new Map(edges))).toEqual(expected);
    },
  );
  test('finds a cycle between authored prerequisites and module order', () => {
    const graph = gateGraph({
      papers: [paper('P', { modules: ['P.m01', 'P.m02'] })],
      modules: [module('P.m01', ['P.m02']), module('P.m02')],
    });
    expect(prerequisiteCycle(graph.edges)).toEqual(['P.m01', 'P.m02', 'P.m01']);
  });
});

test('detects a qualification cycle across paper and module prerequisites', () => {
  const graph = gateGraph({
    papers: [
      paper('P', { modules: ['P.m01'] }),
      paper('Q', { modules: ['Q.m01'], prerequisites: ['P'] }),
    ],
    modules: [module('P.m01', ['Q.m01']), module('Q.m01')],
  });
  expect(prerequisiteProblem(graph)?.message).toContain(
    'P.m01 → Q.m01 → Q → P completion → P.m01',
  );
});

test('rejects credit paths that require the paper being unlocked', () => {
  const graph = gateGraph({
    papers: [paper('P'), paper('Q', { prerequisites: ['P'] }), paper('R')],
    modules: [],
    creditRequirements: [
      {
        code: 'P',
        creditPrerequisite: { minimumCredits: 30, minimumLevel: 4 },
      },
    ],
  });
  expect(prerequisiteProblem(graph)?.message).toContain(
    'only 15 can be earned',
  );
});

test('accepts a credit gate reachable through alternative papers', () => {
  const graph = gateGraph({
    papers: [
      paper('P'),
      paper('Q', { prerequisites: ['P'] }),
      paper('R'),
      paper('S'),
    ],
    modules: [],
    creditRequirements: [
      {
        code: 'P',
        creditPrerequisite: { minimumCredits: 30, minimumLevel: 4 },
      },
    ],
  });
  expect(prerequisiteProblem(graph)).toBeUndefined();
});

describe('submitted mock evidence', () => {
  const blueprint = {
    totalMarks: 10,
    chooseN: 1,
    fixedMocks: ['mock-a'],
    sections: [
      { id: 'a', marks: 5, compulsory: true },
      { id: 'b', marks: 5, compulsory: false },
      { id: 'c', marks: 5, compulsory: false },
    ],
  };
  const a = { max: 5, awarded: 4.5 };
  const b = { max: 5, awarded: 2 };
  const submitted = {
    mockId: 'mock-a',
    seed: 3,
    phase: 'submitted',
    results: { a, b },
  };
  test('uses proportional section totals and keeps fixed mock identity', () => {
    expect(mockAssessment(submitted, blueprint)).toEqual({
      id: 'mock-a',
      percent: 65,
      sections: [90, 40],
    });
  });
  test('distinguishes generated draws by seed', () => {
    const draw = { ...submitted, mockId: 'generated' };
    expect(mockAssessment(draw, blueprint)?.id).toBe('generated:3');
    expect(mockAssessment({ ...draw, seed: 4 }, blueprint)?.id).toBe(
      'generated:4',
    );
  });
  test.each([
    { ...submitted, phase: 'review' },
    { ...submitted, results: undefined },
    { ...submitted, results: { b } },
    { ...submitted, results: { a } },
    { ...submitted, results: { a, b, c: b } },
    { ...submitted, results: { a, b, unknown: b } },
    { ...submitted, results: { a, b: { max: 3, awarded: 2 } } },
  ])('incomplete or malformed mock %j does not count', (result) => {
    expect(mockAssessment(result, blueprint)).toBeUndefined();
  });
});

test('identifies study routes that can skip gate evaluation', () => {
  const graph = gateGraph({
    papers: [
      paper('P', { modules: ['P.m01', 'P.m02'] }),
      paper('Q', { prerequisites: ['P'], modules: ['Q.m01'] }),
      paper('R'),
    ],
    modules: [module('P.m01'), module('P.m02'), module('Q.m01')],
    creditRequirements: [
      {
        code: 'R',
        creditPrerequisite: { minimumCredits: 15, minimumLevel: 4 },
      },
    ],
  });
  expect([...graph.gated]).toEqual([
    'P.m02',
    'P.m02.l01',
    'Q',
    'Q.m01',
    'Q.m01.l01',
    'R',
  ]);
});
