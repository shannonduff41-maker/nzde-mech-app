import { z } from 'zod';

import { hasTotal, Percent, reportDuplicates, Text } from './fields.ts';
import {
  ModuleId,
  OutcomeId,
  PaperCode,
  SkillId,
  Slug,
} from './identifiers.ts';

export const LearningOutcome = z
  .strictObject({
    id: OutcomeId,
    text: Text,
    skills: z.array(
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
    ),
  })
  .superRefine(({ id, skills }, ctx) => {
    skills.forEach((skill, index) => {
      if (!skill.id.startsWith(`${id}.`)) {
        ctx.addIssue({
          code: 'custom',
          path: ['skills', index, 'id'],
          message: `Skill "${skill.id}" must belong to outcome "${id}".`,
        });
      }
    });
    reportDuplicates(
      skills,
      (skill) => skill.id,
      (skill, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['skills', index, 'id'],
          message: `Skill ID "${skill.id}" is already used in outcome "${id}".`,
        });
      },
    );
  })
  .describe('Skill IDs must belong to this outcome and be unique.');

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

export const Paper = z
  .strictObject({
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
    outcomes: z
      .array(LearningOutcome)
      .min(1, 'Add at least one learning outcome to the paper.'),
    plannedStart: plannedMonth.optional(),
    plannedEnd: plannedMonth.optional(),
    modules: z.array(ModuleId),
    studio: z.strictObject({ rehearsal: z.boolean() }).optional(),
    books: z.array(Slug),
  })
  .superRefine(
    (
      { code, status, outcomes, assessment, modules, plannedStart, plannedEnd },
      ctx,
    ) => {
      const outcomeIds = new Set(outcomes.map(({ id }) => id));
      outcomes.forEach(({ id }, index) => {
        if (!id.startsWith(`${code}.`)) {
          ctx.addIssue({
            code: 'custom',
            path: ['outcomes', index, 'id'],
            message: `Outcome "${id}" must belong to paper "${code}".`,
          });
        }
      });
      if (status === 'complete') {
        outcomes.forEach(({ skills }, index) => {
          if (skills.length === 0) {
            ctx.addIssue({
              code: 'custom',
              path: ['outcomes', index, 'skills'],
              message: 'Add at least one skill to the learning outcome.',
            });
          }
        });
      }
      reportDuplicates(
        outcomes,
        ({ id }) => id,
        ({ id }, index) => {
          ctx.addIssue({
            code: 'custom',
            path: ['outcomes', index, 'id'],
            message: `Outcome ID "${id}" is already used in paper "${code}".`,
          });
        },
      );
      assessment.forEach(({ label, outcomes }, index) => {
        outcomes.forEach((id, outcomeIndex) => {
          if (!outcomeIds.has(id)) {
            ctx.addIssue({
              code: 'custom',
              path: ['assessment', index, 'outcomes', outcomeIndex],
              message: `Assessment "${label}" references outcome "${id}", which paper "${code}" does not list.`,
            });
          }
        });
      });
      modules.forEach((id, index) => {
        if (!id.startsWith(`${code}.`)) {
          ctx.addIssue({
            code: 'custom',
            path: ['modules', index],
            message: `Module "${id}" must belong to paper "${code}".`,
          });
        }
      });
      reportDuplicates(
        modules,
        (id) => id,
        (id, index) => {
          ctx.addIssue({
            code: 'custom',
            path: ['modules', index],
            message: `Module ID "${id}" is already listed in paper "${code}".`,
          });
        },
      );
      if (
        plannedStart !== undefined &&
        plannedEnd !== undefined &&
        plannedEnd < plannedStart
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['plannedEnd'],
          message: `Planned end for paper "${code}" must be in or after ${plannedStart}.`,
        });
      }
    },
  )
  .describe(
    'Outcomes and modules must belong to this paper and be unique. Complete papers require at least one skill per outcome. Assessments may reference only listed outcomes. Planned end must be in or after planned start.',
  );

export type LearningOutcome = z.infer<typeof LearningOutcome>;
export type Assessment = z.infer<typeof Assessment>;
export type Paper = z.infer<typeof Paper>;
