import { studyDatabase as db } from './db';

/** Read activity for the dashboard without retaining saved responses or drafts. */
export async function readDashboardActivity(now: Date) {
  const through = now.toISOString();
  const since = new Date(+now - 14 * 86_400_000).toISOString();
  const activity = new Set<string>();
  const attempts: {
    at: string;
    mark: { steps: { misconceptionId: string }[] };
  }[] = [];
  let recordedMs = 0;
  await db.transaction('r', [db.attempts, db.reviewLog], async () => {
    await Promise.all([
      db.attempts.each(({ at, mark }) => {
        if (at > through) return;
        activity.add(at);
        recordedMs += mark.durationMs;
        if (at < since) return;
        const steps = mark.steps.flatMap(({ misconceptionId }) =>
          misconceptionId ? [{ misconceptionId }] : [],
        );
        if (steps.length) attempts.push({ at, mark: { steps } });
      }),
      db.reviewLog.each(({ at }) => {
        if (at <= through) activity.add(at);
      }),
    ]);
  });
  return { activity: [...activity], attempts, recordedMs };
}
