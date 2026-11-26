import { studyDatabase as db } from './db';

/** Read a consistent snapshot of the records that affect study gates. */
export function readMasterySnapshot() {
  return db.transaction(
    'r',
    [db.profile, db.evidence, db.checkpoints, db.lessonProgress, db.exams],
    async () => {
      const [profile, evidence, checkpoints, progress, exams] =
        await Promise.all([
          db.profile.get('me'),
          db.evidence.toArray(),
          db.checkpoints.toArray(),
          db.lessonProgress.toArray(),
          db.exams.toArray(),
        ]);
      return { profile, evidence, checkpoints, progress, exams };
    },
  );
}

/** Check whether weak-spots practice needs to evaluate any mastery evidence. */
export async function hasMasteryEvidence() {
  return (await db.evidence.count()) > 0;
}
