import type { StudyDatabase } from './db';
import type { Attempt, Evidence } from './schema';

type EvidenceEvent = Omit<Evidence, 'id'>;

export function evidenceUid(attemptUid: string, skillId: string) {
  return `${attemptUid}:${skillId}`;
}

/** Project the stored mark and mastery credit onto each distinct skill covered by an attempt. */
export function evidenceFromAttempt(
  attempt: Omit<Attempt, 'id'>,
): EvidenceEvent[] {
  const responses = new Map(
    attempt.responses.map((response) => [response.stepId, response]),
  );
  const unaidedCorrect =
    attempt.mark.awarded === attempt.mark.max &&
    attempt.mark.steps.length > 0 &&
    attempt.mark.steps.every(({ outcome, stepId }) => {
      const response = responses.get(stepId);
      return (
        outcome === 'correct' && response?.usedHints === 0 && !response.revealed
      );
    });
  return [
    ...new Set([attempt.skillId, ...(attempt.additionalSkills ?? [])]),
  ].map((skillId) => ({
    uid: evidenceUid(attempt.uid, skillId),
    attemptUid: attempt.uid,
    skillId,
    loId: skillId.slice(0, skillId.lastIndexOf('.')),
    templateId: attempt.templateId,
    difficulty: attempt.difficulty,
    scoreFraction: attempt.mark.awarded / attempt.mark.max,
    masteryCredit: attempt.skillCredits?.[skillId] ?? attempt.masteryCredit,
    unaidedCorrect,
    timed: attempt.timed,
    ...(attempt.ahead === undefined ? {} : { ahead: attempt.ahead }),
    ...(attempt.aheadFrom ? { aheadFrom: attempt.aheadFrom } : {}),
    at: attempt.at,
  }));
}

/** Regenerate the evidence projection, retaining the numeric key of each surviving event. */
export async function rebuildEvidence(
  table: StudyDatabase['evidence'],
  attempts: readonly Attempt[],
) {
  const keys = new Map((await table.toArray()).map(({ uid, id }) => [uid, id]));
  const rows = attempts.flatMap(evidenceFromAttempt).map((event) => {
    const id = keys.get(event.uid);
    return id === undefined ? event : { ...event, id };
  });
  await table.clear();
  await table.bulkAdd(rows);
  return rows.length;
}
