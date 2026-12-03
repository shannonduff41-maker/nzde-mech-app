import { studyDatabase } from './db';

import type { BackupTables } from './schema';

type Mistake = BackupTables['mistakes'][number];

/** Return at most one unresolved exam mistake per skill, plus any resumed fix-it. */
export function practiceMistakes(resumed?: string, db = studyDatabase) {
  return db.transaction('r', [db.mistakes, db.attempts], async () => {
    const events = await db.mistakes.orderBy('at').reverse().toArray();
    if (!events.length) return [];
    const lastPractice = new Map<string, string>();
    await db.attempts.each(({ context, at, skillId, additionalSkills }) => {
      if (context !== 'practice') return;
      for (const id of [skillId, ...(additionalSkills ?? [])])
        if (at > (lastPractice.get(id) ?? '')) lastPractice.set(id, at);
    });
    const skills = new Map<string, Mistake>();
    for (const event of events) {
      if (
        event.id === resumed ||
        (!skills.has(event.skillId) &&
          event.at > (lastPractice.get(event.skillId) ?? ''))
      )
        skills.set(event.skillId, event);
    }
    return [...skills.values()];
  });
}
