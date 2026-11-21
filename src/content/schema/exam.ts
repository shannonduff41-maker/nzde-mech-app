import { z } from 'zod';

import { hasTotal, reportDuplicates, Text } from './fields.ts';
import { OutcomeId, PaperCode, TemplateId } from './identifiers.ts';

const section = z
  .strictObject({
    id: Text,
    title: Text,
    marks: z.number().positive(),
    compulsory: z
      .boolean()
      .default(true)
      .describe('Set to false to include this section in the chooseN options.'),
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
      .describe(
        'The exact sum of compulsory section marks plus chooseN times the common optional section mark.',
      ),
    rules: z.strictObject({
      answerAll: z
        .boolean()
        .describe(
          'When true, every section is compulsory and chooseN is omitted.',
        ),
      chooseN: z.number().optional().meta({
        type: 'integer',
        minimum: 1,
        description:
          'Required when answerAll is false. Choose at least one and fewer than the number of optional sections.',
      }),
      closedBook: z.boolean(),
      calculator: z.literal('approved-scientific'),
    }),
    sections: z.array(section),
    formulaSheet: Text,
  })
  .superRefine(
    (
      {
        paper,
        sections,
        rules: { answerAll, chooseN },
        readingMinutes,
        durationMinutes,
        totalMarks,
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
      if (readingMinutes > durationMinutes) {
        ctx.addIssue({
          code: 'custom',
          path: ['readingMinutes'],
          message: `Reading time for the "${paper}" blueprint must be at most ${String(durationMinutes)} minutes.`,
        });
      }

      const countedMarks: number[] = [];
      const optionalSections: { id: string; marks: number; index: number }[] =
        [];
      sections.forEach(({ compulsory, id, marks }, index) => {
        if (compulsory) countedMarks.push(marks);
        else optionalSections.push({ id, marks, index });
      });
      let marksSummary = `compulsory section marks (${countedMarks.join(', ') || '0'})`;
      const choosePath = ['rules', 'chooseN'];
      if (answerAll) {
        if (chooseN !== undefined) {
          ctx.addIssue({
            code: 'custom',
            path: choosePath,
            message: `Remove chooseN (${String(chooseN)}) from the "${paper}" blueprint when answerAll is true.`,
          });
        }
        optionalSections.forEach(({ id, marks, index }) => {
          ctx.addIssue({
            code: 'custom',
            path: ['sections', index, 'compulsory'],
            message: `Section "${id}" (${String(marks)} marks) in the "${paper}" blueprint must be compulsory when answerAll is true.`,
          });
        });
        if (optionalSections.length > 0) return;
      } else {
        const firstOptional = optionalSections[0];
        if (!firstOptional) {
          ctx.addIssue({
            code: 'custom',
            path: ['sections'],
            message: `The "${paper}" blueprint has 0 optional sections. Set compulsory to false on at least one section when answerAll is false.`,
          });
        }
        if (chooseN === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: choosePath,
            message: `Set chooseN in the "${paper}" blueprint when answerAll is false (${String(optionalSections.length)} optional sections).`,
          });
          return;
        }
        if (!Number.isInteger(chooseN) || chooseN < 1) {
          ctx.addIssue({
            code: 'custom',
            path: choosePath,
            message: `ChooseN (${String(chooseN)}) in the "${paper}" blueprint must be a whole number of at least 1.`,
          });
          return;
        }
        if (!firstOptional) return;
        if (chooseN >= optionalSections.length) {
          ctx.addIssue({
            code: 'custom',
            path: choosePath,
            message: `ChooseN (${String(chooseN)}) in the "${paper}" blueprint must be less than the optional section count (${String(optionalSections.length)}). Use answerAll with compulsory sections to require every section.`,
          });
          return;
        }
        const unequalSections = optionalSections.filter(
          ({ marks }) => marks !== firstOptional.marks,
        );
        unequalSections.forEach(({ id, marks, index }) => {
          ctx.addIssue({
            code: 'custom',
            path: ['sections', index, 'marks'],
            message: `Optional section "${id}" in the "${paper}" blueprint has ${String(marks)} marks. It must match the ${String(firstOptional.marks)} marks of optional section "${firstOptional.id}".`,
          });
        });
        if (unequalSections.length > 0) return;

        for (const { marks } of optionalSections.slice(0, chooseN)) {
          countedMarks.push(marks);
        }
        marksSummary += ` plus ${String(chooseN)} optional sections at ${String(firstOptional.marks)} marks each`;
      }

      if (!hasTotal(countedMarks, totalMarks)) {
        ctx.addIssue({
          code: 'custom',
          path: ['totalMarks'],
          message: `The "${paper}" blueprint lists totalMarks as ${String(totalMarks)}, but ${marksSummary} must sum to that total.`,
        });
      }
    },
  )
  .describe(
    'Section IDs must be unique. Answer-all exams require every section. Choice exams require all compulsory sections and chooseN of the equal-mark optional sections. Reading time cannot exceed the duration.',
  );

export type ExamBlueprint = z.infer<typeof ExamBlueprint>;
