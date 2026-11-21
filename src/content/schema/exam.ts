import { z } from 'zod';

import { hasTotal, reportDuplicates, Text } from './fields.ts';
import { OutcomeId, PaperCode, TemplateId } from './identifiers.ts';

const section = z
  .strictObject({
    id: Text,
    title: Text,
    marks: z.number().positive(),
    outcomes: z.array(OutcomeId),
    parts: z
      .array(
        z.strictObject({
          pool: z.array(TemplateId).min(2),
          marks: z.number().nonnegative(),
        }),
      )
      .meta({ minItems: 1 }),
  })
  .superRefine(({ id, marks, parts }, ctx) => {
    if (parts.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['parts'],
        message: `Section "${id}" needs at least one part.`,
      });
    } else if (
      !hasTotal(
        parts.map((part) => part.marks),
        marks,
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['marks'],
        message: `Part marks for section "${id}" must sum to its ${String(marks)} marks.`,
      });
    }
  })
  .describe(
    'Each section must contain at least one part. Part marks must sum to section marks.',
  );

export const ExamBlueprint = z
  .strictObject({
    paper: PaperCode,
    durationMinutes: z.number().positive(),
    readingMinutes: z.number().nonnegative(),
    totalMarks: z
      .number()
      .positive()
      .describe('The sum of all section marks must equal totalMarks.'),
    rules: z.strictObject({
      answerAll: z.boolean(),
      chooseN: z.int().positive().optional(),
      closedBook: z.boolean(),
      calculator: z.literal('approved-scientific'),
    }),
    sections: z.array(section),
    formulaSheet: Text,
  })
  .refine(
    ({ sections, totalMarks }) =>
      hasTotal(
        sections.map((section) => section.marks),
        totalMarks,
      ),
    {
      path: ['totalMarks'],
      error: 'Blueprint section marks must sum to totalMarks.',
    },
  )
  .superRefine(
    (
      {
        paper,
        sections,
        rules: { answerAll, chooseN },
        readingMinutes,
        durationMinutes,
      },
      ctx,
    ) => {
      reportDuplicates(
        sections,
        ({ id }) => id,
        ({ id }, index) => {
          ctx.addIssue({
            code: 'custom',
            path: ['sections', index, 'id'],
            message: `Section ID "${id}" is already used in the "${paper}" blueprint.`,
          });
        },
      );
      const choosePath = ['rules', 'chooseN'];
      if (answerAll && chooseN !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: choosePath,
          message: `Remove chooseN from the "${paper}" blueprint when answerAll is true.`,
        });
      } else if (!answerAll && chooseN === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: choosePath,
          message: `Set chooseN in the "${paper}" blueprint when answerAll is false.`,
        });
      } else if (chooseN !== undefined && chooseN > sections.length) {
        ctx.addIssue({
          code: 'custom',
          path: choosePath,
          message: `ChooseN (${String(chooseN)}) exceeds the number of sections (${String(sections.length)}) in the "${paper}" blueprint.`,
        });
      }
      if (readingMinutes > durationMinutes) {
        ctx.addIssue({
          code: 'custom',
          path: ['readingMinutes'],
          message: `Reading time for the "${paper}" blueprint must be at most ${String(durationMinutes)} minutes.`,
        });
      }
    },
  )
  .describe(
    'Section IDs must be unique. Set chooseN only when answerAll is false, up to the number of sections. Reading time cannot exceed the duration.',
  );

export type ExamBlueprint = z.infer<typeof ExamBlueprint>;
