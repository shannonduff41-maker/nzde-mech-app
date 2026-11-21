import { requestPersistence } from './browser-storage';
import { StudyDatabase } from './db';
import { evidenceFromAttempt, rebuildEvidenceRows } from './evidence';
import {
  attemptInput,
  cardRow,
  checkpointRow,
  draftRow,
  examRow,
  lessonProgressRow,
  metaRow,
  noteRow,
  profileRow,
  reviewLogRow,
  rowId,
} from './schema';

import type { Table } from 'dexie';
import type { z } from 'zod';

function readRepository<Row, Key, Insert>(table: Table<Row, Key, Insert>) {
  return {
    get: (key: Key) => table.get(key),
    list: () => table.toArray(),
  };
}

// Keep IndexedDB records JSON-compatible so a backup preserves their exact shape.
function parseRecord<Row>(schema: z.ZodType<Row>, record: Row) {
  const serialised = JSON.stringify(schema.parse(record));
  return schema.parse(JSON.parse(serialised));
}

function writableRepository<Row, Key, Insert>(
  table: Table<Row, Key, Insert>,
  schema: z.ZodType<Insert>,
) {
  return {
    ...readRepository(table),
    async save(record: Insert) {
      const key = await table.put(parseRecord(schema, record));
      void requestPersistence();
      return key;
    },
    remove: (key: Key) => table.delete(key),
  };
}

const generatedId = { id: rowId.optional() };

/** Create typed repositories. Attempt and evidence writes share one transaction. */
export function createRepositories(db: StudyDatabase) {
  return {
    profile: writableRepository(db.profile, profileRow),
    attempts: {
      ...readRepository(db.attempts),
      byTemplate: (templateId: string, from: string, to: string) =>
        db.attempts
          .where('[templateId+at]')
          .between([templateId, from], [templateId, to], true, true)
          .toArray(),
      byOutcome: (loId: string) =>
        db.attempts.where('loId').equals(loId).toArray(),
      bySkill: (skillId: string) =>
        db.attempts.where('skillId').equals(skillId).toArray(),
      async add(input: z.infer<typeof attemptInput>) {
        const attempt = parseRecord(attemptInput, input);
        const id = await db.transaction(
          'rw',
          [db.attempts, db.evidence],
          async () => {
            const id = await db.attempts.add(attempt);
            await db.evidence.bulkAdd(evidenceFromAttempt({ ...attempt, id }));
            return id;
          },
        );
        void requestPersistence();
        return id;
      },
    },
    evidence: {
      ...readRepository(db.evidence),
      bySkill: (skillId: string) =>
        db.evidence.where('skillId').equals(skillId).toArray(),
      byOutcome: (loId: string) =>
        db.evidence.where('loId').equals(loId).toArray(),
      async rebuild() {
        return db.transaction('rw', [db.attempts, db.evidence], async () => {
          const rows = rebuildEvidenceRows(await db.attempts.toArray());
          await db.evidence.clear();
          await db.evidence.bulkAdd(rows);
          return rows.length;
        });
      },
    },
    cards: writableRepository(db.cards, cardRow),
    reviewLog: {
      ...writableRepository(db.reviewLog, reviewLogRow.extend(generatedId)),
      byCard: (cardId: string) =>
        db.reviewLog.where('cardId').equals(cardId).toArray(),
    },
    lessonProgress: writableRepository(db.lessonProgress, lessonProgressRow),
    checkpoints: {
      ...writableRepository(db.checkpoints, checkpointRow.extend(generatedId)),
      byModule: (moduleId: string) =>
        db.checkpoints.where('moduleId').equals(moduleId).toArray(),
    },
    exams: {
      ...writableRepository(db.exams, examRow.extend(generatedId)),
      byPaper: (paper: string) =>
        db.exams.where('paper').equals(paper).toArray(),
    },
    notes: {
      ...writableRepository(db.notes, noteRow.extend(generatedId)),
      byLesson: (lessonId: string) =>
        db.notes.where('lessonId').equals(lessonId).toArray(),
    },
    drafts: writableRepository(db.drafts, draftRow.extend(generatedId)),
    meta: {
      ...readRepository(db.meta),
      async setContentVersionSeen(value: string, now = new Date()) {
        await db.meta.put(
          metaRow.parse({
            key: 'contentVersion',
            value,
            updatedAt: now.toISOString(),
          }),
        );
      },
    },
  };
}

export const studyDatabase = new StudyDatabase();
export const studyRepositories = createRepositories(studyDatabase);
