import { LessonId } from '../content/schema/identifiers';
import { z } from '../content/schema/zod-browser';

export const timestamp = z.iso
  .datetime({ precision: 3 })
  .refine(
    (value) => Number.isFinite(Date.parse(value)),
    'Expected a valid UTC timestamp.',
  );
export const text = z.string().min(1);
export const count = z.int().nonnegative();
export const rowId = z.int().positive();
export const recordUid = z.union([
  z.uuidv4(),
  z.string().regex(/^legacy-[a-f0-9]{64}$/),
]);
export const identified = { id: rowId, uid: recordUid };
export const nonnegative = z.number().nonnegative();
export const mutable = { updatedAt: timestamp };

export const lossCause = z.enum([
  'method',
  'unit',
  'rounding',
  'misread',
  'unattempted',
]);
export const markLoss = z.strictObject({
  cause: lossCause,
  marks: z.number().positive(),
});
export const markResult = z
  .strictObject({
    awarded: nonnegative,
    max: z.number().positive(),
    steps: z.array(
      z.strictObject({
        stepId: text,
        awarded: nonnegative,
        max: z.number().positive(),
        outcome: z.enum([
          'correct',
          'follow-through',
          'partial',
          'unit-error',
          'sigfig-error',
          'misconception',
          'wrong',
          'blank',
          'self-marked',
        ]),
        misconceptionId: text.optional(),
        feedback: z.array(z.string()),
        deductions: z.array(markLoss).optional(),
      }),
    ),
    durationMs: count,
  })
  .refine(
    ({ awarded, max, steps }) =>
      awarded <= max && steps.every((step) => step.awarded <= step.max),
    'Awarded marks must be within the available marks.',
  );

export const lessonProgressRow = z.strictObject({
  lessonId: LessonId,
  opened: timestamp,
  completed: timestamp.optional(),
  scrollPosition: nonnegative,
  checkResults: z.array(markResult),
  ...mutable,
});

export const noteRow = z.strictObject({
  ...identified,
  lessonId: LessonId,
  text: z.string(),
  bookmarked: z.boolean(),
  ...mutable,
});

export const draftRow = z.strictObject({
  ...identified,
  caseId: text,
  artefactId: text,
  text: z.string(),
  ...mutable,
});

export const response = z.strictObject({
  stepId: text,
  raw: z.union([
    z.string(),
    z.array(z.string()),
    z.record(z.string(), z.json()),
    z.null(),
  ]),
  usedHints: count.max(4),
  revealed: z.boolean(),
  ms: count,
  optionOrder: z.array(text).optional(),
});
