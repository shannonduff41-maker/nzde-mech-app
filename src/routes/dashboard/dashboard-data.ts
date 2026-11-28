import { reviewDay } from '../../engine/srs/queue';

import type { Paper } from '../../content/schema';
import type { UnlockStatus } from '../../engine/mastery/access';

const day = 86_400_000;

/** Count the union of official and app credits while showing both individual totals. */
export function creditTracker(
  papers: readonly Paper[],
  officialPasses: ReadonlySet<string>,
  statusOf: (id: string) => UnlockStatus,
) {
  let total = 0;
  let earned = 0;
  let officialCredits = 0;
  let masteredCredits = 0;
  const tiles = papers.map((paper) => {
    const status = statusOf(paper.code);
    const official = officialPasses.has(paper.code);
    const mastered = status === 'mastered' || status === 'needs-refresh';
    const credits = official || mastered ? paper.credits : 0;
    total += paper.credits;
    earned += credits;
    if (official) officialCredits += paper.credits;
    if (mastered) masteredCredits += paper.credits;
    return { ...paper, status, official, earned: credits };
  });
  return { tiles, total, earned, officialCredits, masteredCredits };
}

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

/** Estimate remaining NZQA notional hours per available week, including the end date. */
export function studyPace(
  remainingCredits: number,
  start: string,
  end: string,
  now: Date,
) {
  if (remainingCredits === 0) return 0;
  const today = reviewDay(now);
  const firstDay = Date.parse(start > today ? start : today);
  const days = (Date.parse(end) - firstDay) / day + 1;
  return days > 0 ? (remainingCredits * 10 * 7) / days : null;
}
