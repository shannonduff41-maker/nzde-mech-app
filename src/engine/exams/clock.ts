type Deadlines = { readingEndsAt: number; writingEndsAt: number };

/** Resolve the running phase from absolute wall-clock deadlines. */
export function assessmentClock(
  times: Deadlines,
  now: number,
): { phase: 'reading' | 'writing'; remaining: number } {
  if (now < times.readingEndsAt)
    return { phase: 'reading', remaining: times.readingEndsAt - now };
  return {
    phase: 'writing',
    remaining: Math.max(0, times.writingEndsAt - now),
  };
}

/** Return the most urgent threshold crossed since the previous clock reading. */
export function timerWarning(previousMs: number, remainingMs: number) {
  return [5, 10, 30].find((minutes) => {
    const threshold = minutes * 60_000;
    return (
      remainingMs > 0 && remainingMs <= threshold && previousMs > threshold
    );
  });
}

/** Attribute elapsed time to the open question, within the writing window. */
export function questionTime(times: Deadlines, since: number, now: number) {
  return Math.max(
    0,
    Math.min(now, times.writingEndsAt) - Math.max(since, times.readingEndsAt),
  );
}

export const minutesPerMark = (writingMinutes: number, totalMarks: number) =>
  writingMinutes / totalMarks;

/** Elapsed writing time by which each counted question should be complete. */
export function targetFinishes(
  plan: readonly { id: string; marks: number }[],
  counted: readonly string[],
  pace: number,
) {
  const included = new Set(counted);
  let marks = 0;
  return new Map(
    plan
      .filter(({ id }) => included.has(id))
      .map(({ id, marks: max }) => {
        marks += max;
        return [id, Math.round(marks * pace * 60_000)];
      }),
  );
}
