import { reviewDay } from '../../engine/srs/queue';

import type { Paper } from '../../content/schema';
import type { UnlockStatus } from '../../engine/mastery/access';

const day = 86_400_000;

/** Count each misconception once per recent saved attempt and rank by frequency. */
export function recentMistakes(
  attempts: readonly {
    at: string;
    mark: { steps: readonly { misconceptionId?: string | undefined }[] };
  }[],
  now: Date,
) {
  const counts = new Map<string, number>();
  for (const { at, mark } of attempts) {
    const time = Date.parse(at);
    if (time < +now - 14 * day || time > +now) continue;
    for (const id of new Set(
      mark.steps.map(({ misconceptionId }) => misconceptionId),
    )) {
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
    .slice(0, 5);
}

/** Count contiguous Auckland study days, starting today or yesterday. */
export function studyStreak(activity: readonly string[], now: Date) {
  const days = new Set(
    activity
      .filter((at) => Date.parse(at) <= +now)
      .map((at) => reviewDay(new Date(at))),
  );
  const today = reviewDay(now);
  let cursor = Date.parse(today) - (days.has(today) ? 0 : day);
  let streak = 0;
  while (days.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak += 1;
    cursor -= day;
  }
  return streak;
}

/** Sum distinct, published lesson completions across the subject catalogue. */
export function subjectProgress(
  papers: readonly Paper[],
  modules: Readonly<Record<string, { lessons: readonly { id: string }[] }>>,
  progress: readonly { lessonId: string; completed?: string | undefined }[],
  statusOf: (id: string) => UnlockStatus,
) {
  const completedIds = new Set(
    progress.flatMap(({ lessonId, completed }) =>
      completed ? [lessonId] : [],
    ),
  );
  const tiles = papers.map((paper) => {
    const lessons = new Set(
      paper.modules.flatMap(
        (id) => modules[id]?.lessons.map(({ id }) => id) ?? [],
      ),
    );
    return {
      ...paper,
      status: statusOf(paper.code),
      total: lessons.size,
      completed: [...lessons].filter((id) => completedIds.has(id)).length,
    };
  });
  return {
    tiles,
    total: tiles.reduce((sum, tile) => sum + tile.total, 0),
    completed: tiles.reduce((sum, tile) => sum + tile.completed, 0),
  };
}
