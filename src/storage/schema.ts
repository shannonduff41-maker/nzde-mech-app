import { z } from 'zod';

import { Percent } from '../content/schema/fields';
import {
  CardId,
  LessonId,
  ModuleId,
  OutcomeId,
  PaperCode,
  SkillId,
  TemplateId,
} from '../content/schema/identifiers';
import { Difficulty } from '../content/schema/question';

export const timestamp = z.iso
  .datetime({ precision: 3 })
  .refine(
    (value) => Number.isFinite(Date.parse(value)),
    'Expected a valid UTC timestamp.',
  );
const text = z.string().min(1);
export const contentVersionId = text;
const count = z.int().nonnegative();
export const rowId = z.int().positive();
const nonnegative = z.number().nonnegative();
const fraction = z.number().min(0).max(1);
const mutable = { updatedAt: timestamp };

const response = z.strictObject({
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
});

const markResult = z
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
      }),
    ),
    durationMs: count,
  })
  .refine(
    ({ awarded, max, steps }) =>
      awarded <= max && steps.every((step) => step.awarded <= step.max),
    'Awarded marks must be within the available marks.',
  );

export const profileRow = z.strictObject({
  id: z.literal('me'),
  name: z.string(),
  planStart: z.iso.date().optional(),
  planEnd: z.iso.date().optional(),
  officialResults: z.partialRecord(
    PaperCode,
    z.strictObject({
      passed: z.boolean(),
      percent: Percent.optional(),
      at: z.iso.date().optional(),
    }),
  ),
  settings: z.record(z.string(), z.json()),
  ...mutable,
});

const newAttempt = z.strictObject({
  templateId: TemplateId,
  seed: count.max(0xffffffff),
  contentVersion: contentVersionId,
  loId: OutcomeId,
  skillId: SkillId,
  additionalSkills: z.array(SkillId).optional(),
  difficulty: Difficulty,
  responses: z.array(response),
  mark: markResult,
  masteryCredit: fraction,
  timed: z.boolean(),
  ahead: z.boolean().optional(),
  context: z.enum(['practice', 'review', 'checkpoint', 'exam']),
  at: timestamp,
});

const checkAttemptTarget = ({ skillId, loId }: z.infer<typeof newAttempt>) =>
  skillId.startsWith(`${loId}.s`);

export const attemptInput = newAttempt.refine(
  checkAttemptTarget,
  'The primary skill must belong to the primary outcome.',
);
export const attemptRow = newAttempt
  .extend({ id: rowId })
  .refine(
    checkAttemptTarget,
    'The primary skill must belong to the primary outcome.',
  );
export const evidenceRow = z.strictObject({
  id: rowId,
  attemptId: rowId,
  skillId: SkillId,
  loId: OutcomeId,
  templateId: TemplateId,
  difficulty: Difficulty,
  scoreFraction: fraction,
  masteryCredit: fraction,
  timed: z.boolean(),
  ahead: z.boolean().optional(),
  at: timestamp,
});

export const cardRow = z.strictObject({
  cardId: CardId,
  state: z.record(z.string(), z.json()),
  ...mutable,
});

export const reviewLogRow = z.strictObject({
  id: rowId,
  cardId: CardId,
  log: z.record(z.string(), z.json()),
  at: timestamp,
});

export const lessonProgressRow = z.strictObject({
  lessonId: LessonId,
  opened: timestamp,
  completed: timestamp.optional(),
  scrollPosition: nonnegative,
  checkResults: z.array(markResult),
  ...mutable,
});

export const checkpointRow = z.strictObject({
  id: rowId,
  moduleId: ModuleId,
  percent: Percent,
  passed: z.boolean(),
  at: timestamp,
});

export const examRow = z.strictObject({
  id: rowId,
  paper: PaperCode,
  mockId: text,
  seed: count.max(0xffffffff),
  contentVersion: contentVersionId,
  phase: z.enum(['reading', 'writing', 'review', 'submitted']),
  remainingMs: count,
  responses: z.record(z.string(), z.array(response)),
  results: z.record(z.string(), markResult).optional(),
  ...mutable,
});

export const noteRow = z.strictObject({
  id: rowId,
  lessonId: LessonId,
  text: z.string(),
  bookmarked: z.boolean(),
  ...mutable,
});

export const draftRow = z.strictObject({
  id: rowId,
  caseId: text,
  artefactId: text,
  text: z.string(),
  ...mutable,
});

export const metaRow = z.discriminatedUnion('key', [
  z.strictObject({
    key: z.literal('schemaVersion'),
    value: z.literal(1),
    ...mutable,
  }),
  z.strictObject({
    key: z.literal('lastBackupAt'),
    value: timestamp,
    ...mutable,
  }),
  z.strictObject({
    key: z.literal('contentVersion'),
    value: contentVersionId,
    ...mutable,
  }),
]);

function tableRows<
  Key extends PropertyKey,
  Row extends Record<Key, string | number>,
>(schema: z.ZodType<Row>, key: Key) {
  return z
    .array(schema)
    .refine(
      (rows) => new Set(rows.map((row) => row[key])).size === rows.length,
      'Every record must have a unique key.',
    );
}
export const backupTables = z.strictObject({
  profile: tableRows(profileRow, 'id'),
  attempts: tableRows(attemptRow, 'id'),
  evidence: tableRows(evidenceRow, 'id'),
  cards: tableRows(cardRow, 'cardId'),
  reviewLog: tableRows(reviewLogRow, 'id'),
  lessonProgress: tableRows(lessonProgressRow, 'lessonId'),
  checkpoints: tableRows(checkpointRow, 'id'),
  exams: tableRows(examRow, 'id'),
  notes: tableRows(noteRow, 'id'),
  drafts: tableRows(draftRow, 'id'),
  meta: tableRows(metaRow, 'key'),
});

export type BackupTables = z.infer<typeof backupTables>;
export type Attempt = z.infer<typeof attemptRow>;
export type Evidence = z.infer<typeof evidenceRow>;
