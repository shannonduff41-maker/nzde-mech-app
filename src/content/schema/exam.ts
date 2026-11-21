import { z } from 'zod';

import { hasTotal, Text } from './fields.ts';
import { OutcomeId, PaperCode, TemplateId } from './identifiers.ts';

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
    sections: z.array(
      z.strictObject({
        id: Text,
        title: Text,
        marks: z.number().positive(),
        outcomes: z.array(OutcomeId),
        parts: z.array(
          z.strictObject({
            pool: z.array(TemplateId).min(2),
            marks: z.number().nonnegative(),
          }),
        ),
      }),
    ),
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
  );

export type ExamBlueprint = z.infer<typeof ExamBlueprint>;
