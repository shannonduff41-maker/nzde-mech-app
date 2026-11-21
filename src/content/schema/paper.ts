import { z } from 'zod';

import { hasTotal, Percent, Text } from './fields.ts';
import {
  ModuleId,
  OutcomeId,
  PaperCode,
  SkillId,
  Slug,
} from './identifiers.ts';

export const LearningOutcome = z.strictObject({
  id: OutcomeId,
  text: Text,
  skills: z
    .array(
      z.strictObject({
        id: SkillId,
        text: Text,
        bloom: z.enum([
          'remember',
          'understand',
          'apply',
          'analyse',
          'evaluate',
          'create',
        ]),
      }),
    )
    .min(1),
});

export const Assessment = z.strictObject({
  kind: z.enum([
    'exam',
    'internal',
    'lab',
    'assignment',
    'practical',
    'project',
  ]),
  weightPercent: Percent,
  label: Text,
  outcomes: z.array(OutcomeId),
});

const plannedMonth = z
  .string()
  .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/, 'Expected a month in YYYY-MM format.');

export const Paper = z.strictObject({
  code: PaperCode,
  title: Text,
  level: z.int().min(3).max(7),
  credits: z.literal(15),
  status: z.enum(['planned', 'in-development', 'complete']),
  order: z.int().positive(),
  prerequisites: z.array(PaperCode),
  prerequisiteNote: Text.optional(),
  hasLab: z.boolean(),
  assessment: z
    .array(Assessment)
    .refine(
      (entries) =>
        hasTotal(
          entries.map((entry) => entry.weightPercent),
          100,
        ),
      'Assessment weights must sum to 100.',
    )
    .describe('Assessment weights must sum to 100.'),
  outcomes: z.array(LearningOutcome).min(1),
  plannedStart: plannedMonth.optional(),
  plannedEnd: plannedMonth.optional(),
  modules: z.array(ModuleId),
  books: z.array(Slug),
});

export type LearningOutcome = z.infer<typeof LearningOutcome>;
export type Assessment = z.infer<typeof Assessment>;
export type Paper = z.infer<typeof Paper>;
