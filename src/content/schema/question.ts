import { z } from 'zod';

import { Cite } from './cite.ts';
import { Text } from './fields.ts';
import { OutcomeId, SkillId, Slug, TemplateId } from './identifiers.ts';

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
    z.strictObject({
      type: z.literal('choice'),
      options: z.array(
        z.strictObject({
          id: Text,
          text: Text,
          misconception: Slug.optional(),
        }),
      ),
      correct: z.array(Text).min(1),
      multiple: z.boolean().default(false),
    }),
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

export const Step = z.strictObject({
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
});

export const QuestionTemplate = z.strictObject({
  id: TemplateId,
  revision: z.int().positive().default(1),
  title: Text,
  outcomes: z.array(OutcomeId).min(1),
  skills: z.array(SkillId).min(1),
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
  steps: z.array(Step).min(1),
  cite: z.array(Cite).min(1),
  goldenCases: Text,
  calculator: z.boolean().default(true),
});

export type Difficulty = z.infer<typeof Difficulty>;
export type ParamSpec = z.infer<typeof ParamSpec>;
export type AnswerSpec = z.infer<typeof AnswerSpec>;
export type Step = z.infer<typeof Step>;
export type QuestionTemplate = z.infer<typeof QuestionTemplate>;
