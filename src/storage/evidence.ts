import type { Attempt, Evidence } from './schema';

/** Project the saved mark and mastery credit onto each distinct skill covered by an attempt. */
export function evidenceFromAttempt(attempt: Attempt): Omit<Evidence, 'id'>[] {
  return [
    ...new Set([attempt.skillId, ...(attempt.additionalSkills ?? [])]),
  ].map((skillId) => ({
    attemptId: attempt.id,
    skillId,
    loId: skillId.slice(0, skillId.lastIndexOf('.')),
    templateId: attempt.templateId,
    difficulty: attempt.difficulty,
    scoreFraction: attempt.mark.awarded / attempt.mark.max,
    masteryCredit: attempt.masteryCredit,
    timed: attempt.timed,
    ...(attempt.ahead === undefined ? {} : { ahead: attempt.ahead }),
    at: attempt.at,
  }));
}

/** Regenerate the evidence projection from the latest stored attempts in primary-key order. */
export function rebuildEvidenceRows(attempts: readonly Attempt[]): Evidence[] {
  return [...attempts]
    .sort((left, right) => left.id - right.id)
    .flatMap(evidenceFromAttempt)
    .map((event, index) => ({ ...event, id: index + 1 }));
}
