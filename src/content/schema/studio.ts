import { z } from 'zod';

import { reportDuplicates, Text } from './fields.ts';
import { OutcomeId, SkillId, Slug } from './identifiers.ts';
import { diagramSchemas } from '../../diagrams/diagram-props.ts';

const maxBandPercent = 100;
const band = z
  .strictObject({
    label: Text,
    minPercent: z.number().min(0).meta({ maximum: maxBandPercent }),
    descriptor: Text,
  })
  .superRefine(({ label, minPercent }, ctx) => {
    if (minPercent > maxBandPercent) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPercent'],
        message: `Rubric band "${label}" needs a minimum of at most ${String(maxBandPercent)}%.`,
      });
    }
  });

export const SelfAssessmentRubric = z
  .strictObject({
    bands: z
      .array(band)
      .length(5, 'A self-assessment rubric must contain exactly five bands.')
      .describe(
        'Five uniquely labelled bands in decreasing order of minimum percentage, ending at 0%.',
      ),
  })
  .superRefine(({ bands }, ctx) => {
    reportDuplicates(
      bands,
      ({ label }) => label,
      ({ label }, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['bands', index, 'label'],
          message: `Rubric band label "${label}" is already used.`,
        });
      },
    );
    bands.forEach(({ label, minPercent }, index) => {
      const higherBand = bands[index - 1];
      if (higherBand && minPercent >= higherBand.minPercent) {
        ctx.addIssue({
          code: 'custom',
          path: ['bands', index, 'minPercent'],
          message: `Band "${label}" needs a lower minimum than "${higherBand.label}".`,
        });
      }
    });
    const lowestBand = bands.at(-1);
    if (lowestBand && lowestBand.minPercent !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['bands', bands.length - 1, 'minPercent'],
        message: `Lowest rubric band "${lowestBand.label}" must start at 0%.`,
      });
    }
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
        outcomes: z
          .array(OutcomeId)
          .min(1, 'List at least one learning outcome for the artefact.'),
        skills: z
          .array(SkillId)
          .min(1, 'List at least one skill for the artefact.'),
        autoChecks: z.array(autoCheck),
        rubric: SelfAssessmentRubric,
        exemplar: Text,
        exemplarDrawings: z
          .array(
            z.discriminatedUnion('component', [
              z.strictObject({
                component: z.literal('drawing/IsoView'),
                props: diagramSchemas['drawing/IsoView'],
                caption: Text,
              }),
              z.strictObject({
                component: z.literal('drawing/OrthoViews'),
                props: diagramSchemas['drawing/OrthoViews'],
                caption: Text,
              }),
            ]),
          )
          .optional(),
      }),
    )
    .min(1),
});

export type SelfAssessmentRubric = z.infer<typeof SelfAssessmentRubric>;
export type CaseFile = z.infer<typeof CaseFile>;
