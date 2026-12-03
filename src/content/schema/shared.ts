import { z } from 'zod';

import { Cite } from './cite.ts';
import { Percent, reportDuplicates, Text } from './fields.ts';
import {
  CardId,
  LessonId,
  PaperCode,
  Slug,
  TemplateId,
} from './identifiers.ts';
import { Difficulty } from './question.ts';

export const Card = z
  .discriminatedUnion('kind', [
    z.strictObject({
      id: CardId,
      lesson: LessonId,
      kind: z.literal('concept'),
      front: Text,
      back: Text,
      accept: z.array(Text).min(1).optional(),
    }),
    z.strictObject({
      id: CardId,
      lesson: LessonId,
      kind: z.literal('template'),
      template: TemplateId,
    }),
  ])
  .superRefine(({ id, lesson }, ctx) => {
    const module = lesson.slice(0, lesson.lastIndexOf('.'));
    if (!id.startsWith(`${module}.c.`)) {
      ctx.addIssue({
        code: 'custom',
        path: ['lesson'],
        message: `Lesson "${lesson}" must belong to the same module as card "${id}".`,
      });
    }
  })
  .describe('The card and its lesson must belong to the same module.');
export const Cards = z
  .array(Card)
  .superRefine((cards, ctx) => {
    reportDuplicates(
      cards,
      ({ id }) => id,
      ({ id }, index) => {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: `Card ID "${id}" is already used in this card list.`,
        });
      },
    );
  })
  .describe('Card IDs must be unique within this list.');

export const Book = z.strictObject({
  title: Text,
  authors: z.array(Text).min(1),
  year: z.int().positive().optional(),
  edition: Text.optional(),
  publisher: Text.optional(),
  pageOffsetNote: Text.optional(),
});
export const Books = z.record(Slug, Book);

export const Programme = z
  .strictObject({
    code: z
      .string()
      .regex(/^NZ[0-9]{6}$/, 'Expected a programme code like NZ261204.'),
    title: Text,
    provider: Text,
    credits: z.int().positive(),
    planStart: z.iso.date().optional(),
    planEnd: z.iso.date().optional(),
    papers: z
      .array(
        z.strictObject({
          code: PaperCode,
          order: z.int().positive(),
          credits: z.literal(15),
          prerequisites: z.array(PaperCode),
          creditPrerequisite: z
            .strictObject({
              minimumCredits: z.int().positive(),
              minimumLevel: z.int().min(3).max(7),
            })
            .optional(),
        }),
      )
      .min(1),
  })
  .superRefine(({ code, credits, papers, planStart, planEnd }, ctx) => {
    if (planStart && planEnd && planEnd < planStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['planEnd'],
        message: 'Planned end must be on or after the planned start.',
      });
    }
    reportDuplicates(
      papers,
      (paper) => paper.code,
      (paper, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['papers', index, 'code'],
          message: `Paper code "${paper.code}" is already used in programme "${code}".`,
        });
      },
    );
    reportDuplicates(
      papers,
      ({ order }) => order,
      (paper, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['papers', index, 'order'],
          message: `Paper "${paper.code}" repeats order ${String(paper.order)} in programme "${code}".`,
        });
      },
    );
    const total = papers.reduce((sum, paper) => sum + paper.credits, 0);
    if (credits !== total) {
      ctx.addIssue({
        code: 'custom',
        path: ['credits'],
        message: `Programme "${code}" credits must equal the sum of its paper credits (${String(total)}).`,
      });
    }
  })
  .describe(
    'Paper codes and study orders must be unique. Programme credits must equal the sum of its paper credits.',
  );

export const MasteryConfig = z.strictObject({
  masteredPercent: Percent,
  workingPercent: Percent,
  checkpointPassPercent: Percent,
  mockPassPercent: Percent,
  mockSectionMinPercent: Percent,
  requiredMocks: z.int().positive(),
  examEvidenceMaxAgeDays: z.int().positive(),
  evidenceLimit: z.int().positive(),
  halfLifeDays: z.number().positive(),
  difficultyWeights: z.record(Difficulty, z.number().positive()),
  lowestSkillMultiplier: z.number().positive(),
  hintCreditMultiplier: z.number().min(0).max(1),
  selfMarkedCreditCap: z.number().min(0).max(1),
});

export const Misconception = z.strictObject({
  description: Text,
  fixLesson: LessonId,
});
export const Misconceptions = z.record(Slug, Misconception);

export const Glossary = z.record(
  Slug,
  z.strictObject({
    term: Text,
    definition: Text,
    cite: z
      .array(Cite)
      .min(
        1,
        'List at least one source when adding citations to a glossary entry.',
      )
      .optional(),
  }),
);

const quantity = z.strictObject({
  value: z.number(),
  unit: Text,
  source: Text.trim().min(1, 'Cite a source for the constant.'),
});
const table = z.strictObject({
  source: Text.trim().min(1, 'Cite a source for the table.'),
  units: z.record(z.string(), Text),
  rows: z.array(z.record(z.string(), z.union([z.number(), Text]))).min(1),
});

export const Constants = z.strictObject({
  values: z.record(z.string(), quantity),
  tables: z.record(z.string(), table),
});

export type Card = z.infer<typeof Card>;
export type Cards = z.infer<typeof Cards>;
export type Book = z.infer<typeof Book>;
export type Books = z.infer<typeof Books>;
export type Programme = z.infer<typeof Programme>;
export type MasteryConfig = z.infer<typeof MasteryConfig>;
export type Misconception = z.infer<typeof Misconception>;
export type Misconceptions = z.infer<typeof Misconceptions>;
export type Glossary = z.infer<typeof Glossary>;
export type Constants = z.infer<typeof Constants>;
