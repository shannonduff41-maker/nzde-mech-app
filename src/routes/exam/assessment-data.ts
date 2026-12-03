import { presentPractice } from '../../content/pipeline/practice';
import {
  assembleExam,
  checkpointPlan,
  countQuestions,
} from '../../engine/exams/assembly';
import { assessmentClock } from '../../engine/exams/clock';
import { assessmentReport, lostMarks } from '../../engine/exams/report';
import { bindGenerator } from '../../engine/generators';
import { calculateMasteryCredit, markItem } from '../../engine/marking';
import { masteryConfig } from '../../engine/mastery/config';
import { instantiate } from '../../engine/templates/instantiate';
import { studyRepositories } from '../../storage/repositories';

import type { loadStudyGates } from '../study-gates';
import type { AssessmentSource } from './loader';
import type { MarkResult, Response } from '../../engine/marking';
import type {
  AssessmentCompletion,
  AssessmentDraft,
} from '../../storage/assessment';

export const assessmentStorage = studyRepositories.assessment;

/** Recreate an ordered assessment and its exact questions from the saved seed. */
export async function prepareAssessment(
  source: AssessmentSource,
  seed: number,
) {
  const { checkpoint, exam, paper, fixed } = source;
  const generators = await paper.loadGenerators();
  const assembled = checkpoint
    ? checkpointPlan(checkpoint, seed)
    : exam
      ? assembleExam(exam, seed, fixed)
      : [];
  const plan = source.mini
    ? assembled
        .filter(({ id }) => id === source.mini?.id)
        .map((section) => ({ ...section, compulsory: true }))
    : assembled;
  const templates = new Map(
    paper.templates.map((template) => [template.id, template]),
  );
  const questions = plan.flatMap((section) =>
    section.items.map(({ template: id, seed, marks, difficulty }, part) => {
      const template = templates.get(id);
      if (!template)
        throw new Error(`Assessment template “${id}” is unavailable.`);
      const item = instantiate(
        bindGenerator(
          difficulty ? { ...template, difficulty } : template,
          generators,
        ),
        seed,
        'mathml',
      );
      return {
        key: `q${String(plan.indexOf(section) + 1)}-${String(part + 1)}`,
        section,
        part,
        partCount: section.items.length,
        max: marks,
        template,
        outcomeId:
          template.outcomes.find((outcome) =>
            section.outcomes.includes(outcome),
          ) ??
          template.outcomes[0] ??
          '',
        item,
        presentation: presentPractice(template, item),
      };
    }),
  );
  if (!questions.length) throw new Error('This assessment has no questions.');
  return { plan, questions, generators };
}

export type PreparedAssessment = Awaited<ReturnType<typeof prepareAssessment>>;
export type AssessmentQuestion = PreparedAssessment['questions'][number];

/** Start only after the paper is ready to display. */
export async function startAssessment(source: AssessmentSource, seed: number) {
  const prepared = await prepareAssessment(source, seed);
  const startedAt = Date.now();
  const readingEndsAt = startedAt + Math.round(source.readingMinutes * 60_000);
  const writingEndsAt =
    readingEndsAt + Math.max(1, Math.round(source.writingMinutes * 60_000));
  const session = {
    revision: 0,
    ...(source.checkpoint ? { moduleId: source.checkpoint.id } : {}),
    startedAt,
    readingEndsAt,
    writingEndsAt,
    question: 0,
    visitedAt: startedAt,
    itemTimes: {},
    units: {},
    flags: [],
    selected: [],
    answerOrder: [],
    ahead: source.access.ahead,
    rubric: {},
  };
  const clock = assessmentClock(session, startedAt);
  const draft = await assessmentStorage.start({
    paper: source.paper.paper.code,
    mockId: source.mockId,
    seed,
    contentVersion: source.contentVersion,
    phase: clock.phase,
    remainingMs: clock.remaining,
    responses: {},
    updatedAt: new Date(startedAt).toISOString(),
    session,
  });
  return { draft, prepared };
}

export function hasAnswer(raw: Response['raw']) {
  if (typeof raw === 'string') return raw.trim().length > 0;
  if (Array.isArray(raw)) return raw.some(Boolean);
  return (
    raw !== null &&
    Object.values(raw).some((value) =>
      Array.isArray(value) ? value.length > 0 : Boolean(value),
    )
  );
}

export function emptyResponse(stepId: string): Response {
  return { stepId, raw: null, ms: 0, usedHints: 0, revealed: false };
}

export function responsesFor(
  draft: AssessmentDraft,
  question: AssessmentQuestion,
) {
  return draft.responses[question.key] ?? [];
}

export function countedFor(
  source: AssessmentSource,
  draft: AssessmentDraft,
  prepared: PreparedAssessment,
) {
  const answered = new Set(
    prepared.questions
      .filter((question) =>
        responsesFor(draft, question).some(({ raw }) => hasAnswer(raw)),
      )
      .map(({ section }) => section.id),
  );
  return countQuestions(prepared.plan, source.groups, draft.session.selected, [
    ...(draft.session.answerOrder ?? []).filter((id) => answered.has(id)),
    ...answered,
  ]);
}

/** Any written response awaiting the learner's rubric judgement. */
export function pendingRubrics(
  draft: AssessmentDraft,
  question: AssessmentQuestion,
) {
  const responses = responsesFor(draft, question);
  return question.item.steps.filter(
    ({ answerSpec, id }) =>
      answerSpec.type === 'self-marked' &&
      responses.some(({ stepId, raw }) => stepId === id && hasAnswer(raw)),
  );
}

/** Mark the frozen answers and prepare the timed evidence in one completion bundle. */
export function markAssessment(
  source: AssessmentSource,
  draft: AssessmentDraft,
  prepared: PreparedAssessment,
  gates: Awaited<ReturnType<typeof loadStudyGates>>,
) {
  const lockedAt = draft.session.lockedAt;
  if (lockedAt === undefined)
    throw new Error('Lock the assessment before marking.');
  const counted = new Set(countedFor(source, draft, prepared));
  const policy = source.paper.shared.mastery ?? masteryConfig;
  const at = new Date(lockedAt).toISOString();
  const attempts: AssessmentCompletion['attempts'] = [];
  const mistakes: NonNullable<AssessmentCompletion['mistakes']> = [];
  const itemMarks = new Map<string, MarkResult>();
  const scored = prepared.questions
    .filter(({ section }) => counted.has(section.id))
    .map((question) => {
      const { key, item, section, outcomeId, max, template } = question;
      const provided = responsesFor(draft, question);
      const durationMs = draft.session.itemTimes[key] ?? 0;
      const responses = item.steps.map(
        ({ id, answerSpec: answer }): Response => {
          const response =
            provided.find(({ stepId }) => stepId === id) ?? emptyResponse(id);
          const unit = draft.session.units[key]?.[id]?.trim();
          const { raw } = response;
          return {
            ...response,
            raw:
              answer.type === 'self-marked'
                ? hasAnswer(raw)
                  ? (draft.session.rubric[key]?.[id] ?? [])
                  : null
                : (answer.type === 'numeric' || answer.type === 'notation') &&
                    typeof raw === 'string' &&
                    raw.trim() &&
                    unit
                  ? `${raw.trim()} ${unit}`
                  : answer.type === 'order' &&
                      answer.scoring !== 'position' &&
                      Array.isArray(raw)
                    ? raw.filter(Boolean)
                    : raw,
          };
        },
      );
      const mark = {
        ...markItem(item, responses, {
          markGridSketch: prepared.generators.markGridSketch,
          exam: !!source.exam,
        }),
        durationMs,
      };
      itemMarks.set(key, mark);
      const [skillId, ...additionalSkills] = template.skills;
      if (!skillId) throw new Error('The assessment template has no skill.');
      if (source.exam && max > 0) {
        for (const step of mark.steps)
          for (const loss of lostMarks(step))
            mistakes.push({
              id: JSON.stringify([draft.uid, key, step.stepId, loss.cause]),
              examUid: draft.uid,
              questionId: section.id,
              stepId: step.stepId,
              skillId,
              templateId: item.templateId,
              seed: item.seed,
              cause: loss.cause,
              marks: (loss.marks / mark.max) * max,
              at,
            });
      }
      const credit = (id: string) =>
        calculateMasteryCredit(mark, responses, {
          objectivePass: gates.objectiveSkills.has(id),
          policy,
        });
      const access = gates.questionAccess(template.id, source.checkpoint?.id);
      const ahead =
        draft.session.ahead ||
        source.access.ahead ||
        access.ahead ||
        access.blocked;
      const aheadFrom =
        source.checkpoint && ahead ? source.checkpoint.id : undefined;
      if (max > 0)
        attempts.push({
          templateId: item.templateId,
          seed: item.seed,
          contentVersion: item.contentVersion,
          difficulty: item.difficulty,
          loId: skillId.slice(0, skillId.lastIndexOf('.')),
          skillId,
          additionalSkills,
          responses,
          mark,
          masteryCredit: credit(skillId),
          ...(additionalSkills.length
            ? {
                skillCredits: Object.fromEntries(
                  additionalSkills.map((id) => [id, credit(id)]),
                ),
              }
            : {}),
          ...(ahead ? { ahead: true } : {}),
          ...(aheadFrom ? { aheadFrom } : {}),
          timed: true,
          context: source.checkpoint ? 'checkpoint' : 'exam',
          at,
        });
      return {
        sectionId: section.id,
        outcomeId,
        max,
        awarded: (mark.awarded / mark.max) * max,
        durationMs,
      };
    });
  const totals = assessmentReport(scored);
  const report = {
    ...totals,
    ...(source.pace === undefined
      ? {}
      : {
          questions: prepared.plan.map(({ id, marks }) => {
            const score = totals.sections.find((row) => row.id === id);
            const keys = prepared.questions
              .filter(({ section }) => section.id === id)
              .map(({ key }) => key);
            return {
              id,
              max: marks,
              awarded: score?.awarded ?? 0,
              counted: counted.has(id),
              durationMs: keys.reduce(
                (sum, key) => sum + (draft.session.itemTimes[key] ?? 0),
                0,
              ),
              targetMs: Math.round(marks * (source.pace ?? 0) * 60_000),
            };
          }),
          losses: mistakes.map(({ cause, marks }) => ({ cause, marks })),
        }),
  };
  const pass = policy.checkpointPassPercent;
  const percent = Math.min(
    100,
    (report.total.awarded / report.total.max) * 100,
  );
  const completion: AssessmentCompletion = { attempts, mistakes };
  if (source.checkpoint)
    completion.checkpoint = {
      moduleId: source.checkpoint.id,
      percent,
      passed: percent >= pass,
      ...(draft.session.ahead ||
      gates.access(source.checkpoint.id).reasons.length > 0
        ? { ahead: true }
        : {}),
      at,
    };
  const results = Object.fromEntries(
    report.sections.map(({ id, awarded, durationMs }) => {
      const section = prepared.plan.find((entry) => entry.id === id);
      if (!section) throw new Error('The assessment section is missing.');
      return [
        id,
        {
          awarded: Math.min(awarded, section.marks),
          max: section.marks,
          durationMs,
          steps: [],
        },
      ];
    }),
  );
  const marked: AssessmentDraft = {
    ...draft,
    phase: 'submitted',
    results,
    session: {
      ...draft.session,
      itemMarks: Object.fromEntries(itemMarks),
      report,
      ...(source.checkpoint ? { checkpointPass: pass } : {}),
    },
  };
  return { marked, completion };
}
