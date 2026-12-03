import { z } from 'zod';

import { hasTotal, reportDuplicates, Text } from './fields.ts';
import { OutcomeId, PaperCode, TemplateId } from './identifiers.ts';

const halfMarks = z
  .number()
  .nonnegative()
  .multipleOf(0.5)
  .refine(
    (value) => Number.isInteger(value * 2),
    'Invalid number: must be a multiple of 0.5',
  );
const choiceGroup = z.strictObject({
  id: Text,
  chooseN: z.int().positive(),
  sections: z.array(Text).min(2),
});
export type ChoiceGroup = z.infer<typeof choiceGroup>;

const section = z
  .strictObject({
    id: Text,
    title: Text,
    marks: halfMarks.gt(0),
    compulsory: z
      .boolean()
      .default(true)
      .describe('Set to false to include this section in the chooseN options.'),
    outcomes: z.array(OutcomeId),
    parts: z
      .array(
        z.strictObject({
          pool: z.array(TemplateId).min(2),
          marks: halfMarks,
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
    durationMinutes: z.number().positive().default(180),
    readingMinutes: z.number().nonnegative().default(10),
    totalMarks: halfMarks
      .gt(0)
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
      choiceGroups: z.array(choiceGroup).min(1).optional(),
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
        rules: { answerAll, chooseN, choiceGroups },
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

      if (choiceGroups) {
        if (answerAll || chooseN !== undefined)
          ctx.addIssue({
            code: 'custom',
            path: ['rules', 'choiceGroups'],
            message:
              'Use answerAll false and omit the legacy chooseN when choiceGroups are defined.',
          });
        const byId = new Map(sections.map((section) => [section.id, section]));
        const members = new Set<string>();
        const groups = new Set<string>();
        let total = 0;
        choiceGroups.forEach((group, index) => {
          const path = ['rules', 'choiceGroups', index];
          if (groups.has(group.id))
            ctx.addIssue({
              code: 'custom',
              path: [...path, 'id'],
              message: 'Choice group IDs must be unique.',
            });
          groups.add(group.id);
          if (group.chooseN >= group.sections.length)
            ctx.addIssue({
              code: 'custom',
              path: [...path, 'chooseN'],
              message: 'Choose fewer questions than the group contains.',
            });
          const marks = byId.get(group.sections[0] ?? '')?.marks;
          group.sections.forEach((id, i) => {
            const section = byId.get(id);
            if (
              !section ||
              members.has(id) ||
              section.compulsory ||
              section.marks !== marks
            )
              ctx.addIssue({
                code: 'custom',
                path: [...path, 'sections', i],
                message:
                  'Each choice question must exist, be optional, have the same marks as its group and appear only once.',
              });
            members.add(id);
          });
          total += (marks ?? 0) * group.chooseN;
        });
        sections.forEach(({ id, marks, compulsory }, index) => {
          if (compulsory) total += marks;
          else if (!members.has(id))
            ctx.addIssue({
              code: 'custom',
              path: ['sections', index, 'compulsory'],
              message: 'Every optional question must belong to a choice group.',
            });
        });
        if (total !== totalMarks)
          ctx.addIssue({
            code: 'custom',
            path: ['totalMarks'],
            message: `Compulsory questions and required choices sum to ${String(total)} marks.`,
          });
        return;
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
