import { z } from 'zod';

import { evidenceUid } from './evidence';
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
export const recordUid = z.union([
  z.uuidv4(),
  z.string().regex(/^legacy-[a-f0-9]{64}$/),
]);
const identified = { id: rowId, uid: recordUid };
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
export const legacyAttemptRow = newAttempt
  .extend({ id: rowId })
  .refine(checkAttemptTarget);
export const attemptRow = newAttempt
  .extend(identified)
  .refine(
    checkAttemptTarget,
    'The primary skill must belong to the primary outcome.',
  );
export const evidenceRow = z.strictObject({
  id: rowId,
  uid: z.string(),
  attemptUid: recordUid,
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
  ...identified,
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
  ...identified,
  moduleId: ModuleId,
  percent: Percent,
  passed: z.boolean(),
  at: timestamp,
});

export const examRow = z.strictObject({
  ...identified,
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

const schemaMetaRow = z.strictObject({
  key: z.literal('schemaVersion'),
  value: z.literal(2),
  ...mutable,
});
const commonMetaRows = [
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
];
export const metaRow = z.discriminatedUnion('key', [
  schemaMetaRow,
  ...commonMetaRows,
]);
export const legacyMetaRow = z.discriminatedUnion('key', [
  schemaMetaRow.extend({ value: z.literal(1) }),
  ...commonMetaRows,
]);

export function tableRows<
  Key extends PropertyKey,
  Row extends Record<Key, string | number>,
>(schema: z.ZodType<Row>, key: Key) {
  return z
    .array(schema)
    .refine(uniqueBy(key), 'Every record must have a unique key.');
}

export function uniqueBy<Key extends PropertyKey>(key: Key) {
  return (rows: readonly Record<Key, string | number>[]) =>
    new Set(rows.map((row) => row[key])).size === rows.length;
}

function identifiedRows<Row extends { id: number; uid: string }>(
  schema: z.ZodType<Row>,
) {
  return tableRows(schema, 'id').refine(
    uniqueBy('uid'),
    'Every record must have a unique identity.',
  );
}
export const backupTables = z.strictObject({
  profile: tableRows(profileRow, 'id'),
  attempts: identifiedRows(attemptRow),
  evidence: identifiedRows(evidenceRow),
  cards: tableRows(cardRow, 'cardId'),
  reviewLog: identifiedRows(reviewLogRow),
  lessonProgress: tableRows(lessonProgressRow, 'lessonId'),
  checkpoints: identifiedRows(checkpointRow),
  exams: identifiedRows(examRow),
  notes: identifiedRows(noteRow),
  drafts: identifiedRows(draftRow),
  meta: tableRows(metaRow, 'key'),
});

export type BackupTables = z.infer<typeof backupTables>;
export type Attempt = z.infer<typeof attemptRow>;
export type Evidence = z.infer<typeof evidenceRow>;

/** Validate that each evidence identity names its attempt and skill. */
export function hasEvidenceReferences(tables: BackupTables) {
  const attempts = new Set(tables.attempts.map(({ uid }) => uid));
  return tables.evidence.every(
    ({ attemptUid, skillId, uid }) =>
      attempts.has(attemptUid) && uid === evidenceUid(attemptUid, skillId),
  );
}
