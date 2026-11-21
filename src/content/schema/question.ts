import { z } from 'zod';

import { Cite } from './cite.ts';
import { reportDuplicates, Text } from './fields.ts';
import {
  checkSkillOutcomes,
  OutcomeId,
  SkillId,
  Slug,
  TemplateId,
} from './identifiers.ts';

export const Difficulty = z.enum(['intro', 'core', 'exam', 'stretch']);

export const ParamSpec = z.discriminatedUnion(
  'kind',
  [
    z
      .strictObject({
        kind: z.literal('range'),
        min: z.number(),
        max: z.number(),
        step: z.number().positive(),
        unit: Text.optional(),
      })
      .refine(({ min, max }) => min <= max, {
        path: ['max'],
        error: 'Range maximum must be at least the minimum.',
      })
      .describe('Range maximum must be at least the minimum.'),
    z.strictObject({
      kind: z.literal('choice'),
      values: z.array(z.union([z.number(), Text])).min(1),
      unit: Text.optional(),
    }),
    z.strictObject({ kind: z.literal('table'), table: Text, keyColumn: Text }),
  ],
  { error: 'Expected parameter kind range, choice or table.' },
);

export const AnswerSpec = z.discriminatedUnion(
  'type',
  [
    z.strictObject({
      type: z.literal('numeric'),
      expr: Text,
      check: Text,
      unit: Text,
      acceptUnits: z.array(Text).optional(),
      tolerance: z
        .strictObject({
          rel: z.number().nonnegative().default(0.01),
          abs: z.number().nonnegative().optional(),
        })
        .default({ rel: 0.01 }),
      sigFigs: z.int().positive().optional(),
      unitPenalty: z.number().nonnegative().default(0.5),
    }),
    z
      .strictObject({
        type: z.literal('choice'),
        options: z
          .array(
            z.strictObject({
              id: Text,
              text: Text,
              misconception: Slug.optional(),
            }),
          )
          .min(2, 'A choice answer needs at least two options.'),
        correct: z.array(Text).min(1, 'List at least one correct option ID.'),
        multiple: z.boolean().default(false),
      })
      .superRefine(({ options, correct, multiple }, ctx) => {
        reportDuplicates(
          options,
          ({ id }) => id,
          ({ id }, index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['options', index, 'id'],
              message: `Choice option ID "${id}" is already used.`,
            });
          },
        );
        const optionIds = new Set(options.map(({ id }) => id));
        correct.forEach((id, index) => {
          if (!optionIds.has(id)) {
            ctx.addIssue({
              code: 'custom',
              path: ['correct', index],
              message: `Correct option ID "${id}" is missing from the choice options.`,
            });
          }
        });
        if (!multiple && correct.length > 1) {
          ctx.addIssue({
            code: 'custom',
            path: ['correct'],
            message: `Single-choice answers need exactly one correct option ID. Found ${correct.map((id) => JSON.stringify(id)).join(', ')}.`,
          });
        }
      })
      .describe(
        'Choice option IDs must be unique. Correct IDs must appear in the options, with exactly one when multiple is false.',
      ),
    z.strictObject({
      type: z.literal('blank'),
      accept: z.array(Text).min(1),
      normalise: z
        .array(z.enum(['case', 'whitespace', 'plural', 'hyphen']))
        .default(['case', 'whitespace']),
    }),
    z.strictObject({
      type: z.literal('order'),
      items: z.array(Text).min(2),
      scoring: z.enum(['exact', 'lcs']).default('lcs'),
    }),
    z.strictObject({
      type: z.literal('match'),
      pairs: z.array(z.tuple([Text, Text])).min(2),
    }),
    z.strictObject({
      type: z.literal('notation'),
      expr: Text,
      check: Text,
      form: z.enum(['scientific', 'engineering', 'prefix']),
      unit: Text,
      sigFigs: z.int().positive(),
    }),
    z.strictObject({
      type: z.literal('hotspot'),
      diagram: Text,
      targets: z.array(z.strictObject({ id: Text, label: Text })),
    }),
    z.strictObject({ type: z.literal('grid-sketch'), generator: Text }),
    z.strictObject({
      type: z.literal('self-marked'),
      modelAnswer: Text,
      keyPoints: z
        .array(z.strictObject({ text: Text, marks: z.number().positive() }))
        .min(1),
    }),
  ],
  { error: 'Expected a supported answer type.' },
);

export const Step = z
  .strictObject({
    id: Text,
    prompt: Text,
    marks: z.number().positive(),
    answer: AnswerSpec,
    hint: z.array(Text).max(4).default([]),
    followThrough: z.array(Text).default([]),
    misconceptions: z
      .array(z.strictObject({ id: Slug, expr: Text, feedback: Text }))
      .default([]),
    workedSolution: Text,
  })
  .superRefine(({ id, misconceptions }, ctx) => {
    reportDuplicates(
      misconceptions,
      (misconception) => misconception.id,
      (misconception, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['misconceptions', index, 'id'],
          message: `Misconception ID "${misconception.id}" is already used in step "${id}".`,
        });
      },
    );
  });

export const QuestionTemplate = z
  .strictObject({
    id: TemplateId,
    revision: z.int().positive().default(1),
    title: Text,
    outcomes: z
      .array(OutcomeId)
      .min(1, 'List at least one learning outcome for the question template.'),
    skills: z
      .array(SkillId)
      .min(1, 'List at least one skill for the question template.'),
    difficulty: Difficulty,
    examStyle: z
      .strictObject({ section: Text, typicalMarks: z.number().positive() })
      .optional(),
    params: z.record(z.string(), ParamSpec),
    derived: z.record(z.string(), Text).default({}),
    constraints: z.array(Text).default([]),
    stem: Text,
    diagram: z
      .strictObject({ component: Text, props: z.record(z.string(), Text) })
      .optional(),
    steps: z
      .array(Step)
      .min(1, 'Add at least one step to the question template.'),
    cite: z
      .array(Cite)
      .min(1, 'Cite at least one source for the question template.'),
    goldenCases: Text,
    calculator: z.boolean().default(true),
  })
  .superRefine((template, ctx) => {
    checkSkillOutcomes(template, `template "${template.id}"`, ctx);
    const earlierSteps = new Set<string>();
    template.steps.forEach(({ id, followThrough }, index) => {
      if (earlierSteps.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index, 'id'],
          message: `Step ID "${id}" is already used in template "${template.id}".`,
        });
      }
      followThrough.forEach((dependency, dependencyIndex) => {
        if (!earlierSteps.has(dependency)) {
          ctx.addIssue({
            code: 'custom',
            path: ['steps', index, 'followThrough', dependencyIndex],
            message: `Step "${id}" follows through to "${dependency}", which is not an earlier step.`,
          });
        }
      });
      earlierSteps.add(id);
    });
  })
  .describe(
    'Step IDs must be unique. Follow-through must refer to earlier steps. Each skill must belong to a listed outcome.',
  );

export type Difficulty = z.infer<typeof Difficulty>;
export type ParamSpec = z.infer<typeof ParamSpec>;
export type AnswerSpec = z.infer<typeof AnswerSpec>;
export type Step = z.infer<typeof Step>;
export type QuestionTemplate = z.infer<typeof QuestionTemplate>;
