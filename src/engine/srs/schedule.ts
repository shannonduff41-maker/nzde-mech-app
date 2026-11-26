import { createEmptyCard, fsrs, Rating } from 'ts-fsrs';

import type { ReviewGrade } from './grade';
import type { CardInput } from 'ts-fsrs';

const scheduler = fsrs({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: false,
});

/** Schedule one graded recall using the supplied instant and a pinned FSRS configuration. */
export function scheduleReview(
  card: CardInput | undefined,
  grade: ReviewGrade,
  now: Date,
) {
  return scheduler.next(card ?? createEmptyCard(now), now, Rating[grade]);
}
