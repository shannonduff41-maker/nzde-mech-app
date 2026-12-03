import { studyDatabase as db } from './db';
import { studioStorage } from './studio';

/** Read a consistent snapshot of the records that affect study gates. */
export function readMasterySnapshot() {
  return db.transaction(
    'r',
    [
      db.profile,
      db.evidence,
      db.checkpoints,
      db.lessonProgress,
      db.exams,
      db.drafts,
    ],
    async () => {
      const [profile, evidence, checkpoints, progress, exams, studioDrafts] =
        await Promise.all([
          db.profile.get('me'),
          db.evidence.toArray(),
          db.checkpoints.toArray(),
          db.lessonProgress.toArray(),
          db.exams.toArray(),
          studioStorage.list(),
        ]);
      return { profile, evidence, checkpoints, progress, exams, studioDrafts };
    },
  );
}

/** Check whether weak-spots practice needs to evaluate any mastery evidence. */
export async function hasMasteryEvidence() {
  return (await db.evidence.count()) > 0;
}
