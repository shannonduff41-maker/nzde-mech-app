import { assessmentSession } from './assessment-schema';
import { evidenceUid } from './evidence';
import {
  count,
  draftRow,
  identified,
  lessonProgressRow,
  markLoss,
  markResult,
  mutable,
  noteRow,
  recordUid,
  response,
  rowId,
  text,
  timestamp,
} from './lesson-schema';
import { Percent } from '../content/schema/fields';
import {
  CardId,
  ModuleId,
  OutcomeId,
  PaperCode,
  SkillId,
  TemplateId,
} from '../content/schema/identifiers';
import { Difficulty } from '../content/schema/question';
import { z } from '../content/schema/zod-browser';

export {
  draftRow,
  lessonProgressRow,
  noteRow,
  rowId,
  timestamp,
} from './lesson-schema';

export const contentVersionId = text;
const fraction = z.number().min(0).max(1);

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
  paperCompletion: z
    .partialRecord(
      PaperCode,
      z.strictObject({
        studioComplete: z.boolean().optional(),
        labComplete: z.boolean().optional(),
      }),
    )
    .optional(),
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
  skillCredits: z.record(SkillId, fraction).optional(),
  timed: z.boolean(),
  ahead: z.boolean().optional(),
  aheadFrom: ModuleId.optional(),
  context: z.enum(['practice', 'review', 'checkpoint', 'exam']),
  at: timestamp,
});

const checkAttemptTarget = ({ skillId, loId }: z.infer<typeof newAttempt>) =>
  skillId.startsWith(`${loId}.s`);

const validAttempt = newAttempt
  .refine(
    checkAttemptTarget,
    'The primary skill must belong to the primary outcome.',
  )
  .refine(
    ({ skillCredits, skillId, additionalSkills }) => {
      const assigned = new Set([skillId, ...(additionalSkills ?? [])]);
      return Object.keys(skillCredits ?? {}).every((id) => assigned.has(id));
    },
    {
      path: ['skillCredits'],
      message:
        'Mastery evidence must belong to a skill assessed by this attempt.',
    },
  )
  .refine(({ aheadFrom, ahead }) => !aheadFrom || ahead === true, {
    path: ['aheadFrom'],
    message: 'An ahead scope must belong to a study-ahead attempt.',
  });

export const attemptInput = validAttempt;
export const legacyAttemptRow = validAttempt.safeExtend({ id: rowId });
export const attemptRow = validAttempt.safeExtend(identified);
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
  aheadFrom: ModuleId.optional(),
  unaidedCorrect: z.boolean().optional(),
  at: timestamp,
});

export const reviewCardId = z.union([CardId, TemplateId]);

export const cardRow = z.strictObject({
  cardId: reviewCardId,
  state: z.record(z.string(), z.json()),
  ...mutable,
});

export const reviewLogRow = z.strictObject({
  ...identified,
  cardId: reviewCardId,
  log: z.record(z.string(), z.json()),
  at: timestamp,
});

export const checkpointRow = z.strictObject({
  ...identified,
  moduleId: ModuleId,
  percent: Percent,
  passed: z.boolean(),
  ahead: z.boolean().optional(),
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
  session: assessmentSession.optional(),
  ...mutable,
});

const schemaMetaRow = z.strictObject({
  key: z.literal('schemaVersion'),
  value: z.literal(5),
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
export const v4MetaRow = z.discriminatedUnion('key', [
  schemaMetaRow.extend({ value: z.literal(4) }),
  ...commonMetaRows,
]);
export const v3MetaRow = z.discriminatedUnion('key', [
  schemaMetaRow.extend({ value: z.literal(3) }),
  ...commonMetaRows,
]);
export const v2MetaRow = z.discriminatedUnion('key', [
  schemaMetaRow.extend({ value: z.literal(2) }),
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
export const watchLaterRow = z.strictObject({
  id: z.string().regex(/^DE[0-9]{4}d?\/[a-z0-9]+(?:-[a-z0-9]+)*$/u),
  videoId: z.string().regex(/^[\w-]{11}$/u),
  title: text,
  startSeconds: count.optional(),
  ...mutable,
});
export const mistakeRow = markLoss.extend({
  id: text,
  examUid: recordUid,
  questionId: text,
  stepId: text,
  skillId: SkillId,
  templateId: TemplateId,
  seed: count.max(0xffffffff),
  at: timestamp,
});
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
  watchLater: tableRows(watchLaterRow, 'id'),
  mistakes: tableRows(mistakeRow, 'id'),
});

export type BackupTables = z.infer<typeof backupTables>;
export type Attempt = z.infer<typeof attemptRow>;
export type Evidence = z.infer<typeof evidenceRow>;

/** Validate that each evidence identity names its attempt and skill. */
export function hasEvidenceReferences(
  tables: Pick<BackupTables, 'attempts' | 'evidence'>,
) {
  const attempts = new Set(tables.attempts.map(({ uid }) => uid));
  return tables.evidence.every(
    ({ attemptUid, skillId, uid }) =>
      attempts.has(attemptUid) && uid === evidenceUid(attemptUid, skillId),
  );
}
