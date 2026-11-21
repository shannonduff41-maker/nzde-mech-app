import { z } from 'zod';

import { Percent, Text } from './fields.ts';
import { OutcomeId, SkillId, Slug } from './identifiers.ts';

export const SelfAssessmentRubric = z.strictObject({
  bands: z
    .array(
      z.strictObject({
        label: Text,
        minPercent: Percent,
        descriptor: Text,
      }),
    )
    .length(5, 'A self-assessment rubric must contain exactly five bands.')
    .refine(
      (bands) =>
        bands.every(
          (band, index) =>
            index === 0 ||
            band.minPercent < (bands[index - 1]?.minPercent ?? 0),
        ),
      'Band minimum percentages must decrease from highest to lowest.',
    )
    .describe('Five bands ordered from highest to lowest minimum percentage.'),
});

const autoCheck = z.discriminatedUnion('kind', [
  z
    .strictObject({
      kind: z.literal('word-count'),
      min: z.int().nonnegative(),
      max: z.int().positive(),
    })
    .refine(({ min, max }) => min <= max, {
      path: ['max'],
      error: 'Maximum word count must be at least the minimum.',
    }),
  z.strictObject({ kind: z.literal('section'), heading: Text }),
  z.strictObject({
    kind: z.enum([
      'subject-line',
      'greeting',
      'request-sentence',
      'sign-off',
      'citations',
      'figure-captions',
    ]),
  }),
]);

export const CaseFile = z.strictObject({
  id: Slug,
  title: Text,
  fictional: z.literal(true),
  brief: Text,
  artefacts: z
    .array(
      z.strictObject({
        id: Slug,
        title: Text,
        prompt: Text,
        outcomes: z.array(OutcomeId).min(1),
        skills: z.array(SkillId).min(1),
        autoChecks: z.array(autoCheck),
        rubric: SelfAssessmentRubric,
        exemplar: Text,
      }),
    )
    .min(1),
});

export type SelfAssessmentRubric = z.infer<typeof SelfAssessmentRubric>;
export type CaseFile = z.infer<typeof CaseFile>;
