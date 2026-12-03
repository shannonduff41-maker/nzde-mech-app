import { requestPersistence } from './browser-storage';
import { studyDatabase } from './db';
import { draftRow } from './lesson-schema';
import { parseRecord, StudyDraftConflict } from './record';
import {
  latestStudioDrafts,
  studioDraftKey,
  isStudioDraft,
} from './studio-keys';

import type { StudyDatabase } from './db';

/** Store studio text within the existing backup format, serialising competing edits. */
export function createStudioStorage(db: StudyDatabase) {
  function list() {
    return db.drafts.filter(isStudioDraft).toArray();
  }
  return {
    list,
    async save(
      caseId: string,
      artefactId: string,
      previous: string | undefined,
      text: string,
    ) {
      await db.transaction('rw', db.drafts, async () => {
        const drafts = await db.drafts
          .filter(
            (row) => row.caseId === caseId && row.artefactId === artefactId,
          )
          .toArray();
        const current = latestStudioDrafts(drafts).get(
          studioDraftKey(caseId, artefactId),
        );
        if (current?.text !== previous) throw new StudyDraftConflict();
        const record = parseRecord(draftRow.omit({ id: true }), {
          caseId,
          artefactId,
          text,
          uid: current?.uid ?? crypto.randomUUID(),
          updatedAt: new Date().toISOString(),
        });
        await db.drafts.put(current ? { ...record, id: current.id } : record);
      });
      void requestPersistence();
      return text;
    },
  };
}

export const studioStorage = createStudioStorage(studyDatabase);
