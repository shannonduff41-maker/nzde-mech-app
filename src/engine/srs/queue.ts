const auckland = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Pacific/Auckland',
});

interface ReviewBudget {
  total: number;
  fresh: number;
}

export interface ReviewCandidate {
  id: string;
  lesson: string;
  due?: string;
  lapsed?: boolean;
}

/** Return the learner’s calendar date regardless of the device time zone. */
export function reviewDay(now: Date) {
  return auckland.format(now);
}

/** Count completed reviews and first introductions in the current Auckland day. */
export function reviewUsage(
  logs: readonly { at: string; isNew: boolean }[],
  now: Date,
): ReviewBudget {
  const today = reviewDay(now);
  const reviews = logs.filter(({ at }) => reviewDay(new Date(at)) === today);
  return {
    total: reviews.length,
    fresh: reviews.filter(({ isNew }) => isNew).length,
  };
}

/** Resolve the caps from the study profile, with defaults of 30 reviews and 10 introductions. */
export function reviewLimits(settings?: Record<string, unknown>): ReviewBudget {
  const limit = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
      ? value
      : fallback;
  return {
    total: limit(settings?.reviewCap, 30),
    fresh: limit(settings?.newCardLimit, 10),
  };
}

function roundRobin<T>(groups: Iterable<readonly T[]>) {
  const active = [...groups].map((group) => group.values());
  const result: T[] = [];
  while (active.length) {
    for (const group of active.splice(0)) {
      const next = group.next();
      if (!next.done) {
        result.push(next.value);
        active.push(group);
      }
    }
  }
  return result;
}

const parentOf = (id: string) => id.slice(0, id.lastIndexOf('.'));

function interleave<T extends ReviewCandidate>(
  cards: T[],
  history: readonly string[],
) {
  const recent = new Map<string, number>();
  history.forEach((lesson, index) => {
    const module = parentOf(lesson);
    recent.set(module, index);
    recent.set(parentOf(module), index);
  });
  const byRecency = (
    [a]: readonly [string, unknown],
    [b]: readonly [string, unknown],
  ) => (recent.get(a) ?? -1) - (recent.get(b) ?? -1);
  cards.sort(
    (a, b) =>
      (a.due ?? '').localeCompare(b.due ?? '') || a.id.localeCompare(b.id),
  );
  const papers = new Map<string, Map<string, T[]>>();
  for (const card of cards) {
    const module = parentOf(card.lesson);
    const paper = parentOf(module);
    const modules = papers.get(paper) ?? new Map<string, T[]>();
    const group = modules.get(module) ?? [];
    group.push(card);
    modules.set(module, group);
    papers.set(paper, modules);
  }
  return roundRobin(
    [...papers]
      .sort(byRecency)
      .map(([, modules]) =>
        roundRobin([...modules].sort(byRecency).map(([, group]) => group)),
      ),
  );
}

/** Build the remaining queue, prioritising relearning, scheduled reviews and new cards in order. */
export function buildReviewQueue<T extends ReviewCandidate>(
  cards: readonly T[],
  studied: ReadonlySet<string>,
  now: Date,
  limits: ReviewBudget,
  used: ReviewBudget,
  history: readonly string[] = [],
): T[] {
  const remaining = Math.max(0, limits.total - used.total);
  const newRemaining = Math.max(0, limits.fresh - used.fresh);
  const instant = now.toISOString();
  const eligible = cards.filter(({ lesson }) => studied.has(lesson));
  const due = eligible.filter(({ due }) => due !== undefined && due <= instant);
  const lapsed = interleave(
    due.filter(({ lapsed }) => lapsed),
    history,
  );
  const scheduled = interleave(
    due.filter(({ lapsed }) => !lapsed),
    [...history, ...lapsed.map(({ lesson }) => lesson)],
  );
  const fresh = interleave(
    eligible.filter(({ due }) => due === undefined),
    [
      ...history,
      ...lapsed.map(({ lesson }) => lesson),
      ...scheduled.map(({ lesson }) => lesson),
    ],
  ).slice(0, newRemaining);
  return [...lapsed, ...scheduled, ...fresh].slice(0, remaining);
}
