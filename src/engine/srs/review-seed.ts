import { seedFrom } from '../random';

/** Replay a stable sequence of unsigned seeds, skipping immediate repeats of the displayed prompt. */
export function prepareReviewDraw<T>(
  cardId: string,
  previous: number | undefined,
  draw: (seed: number) => T,
  promptKey?: (value: T) => string,
): { seed: number; value: T } {
  if (previous === undefined) {
    const seed = seedFrom(cardId, 0).int(0, 0xffffffff);
    return { seed, value: draw(seed) };
  }
  const seed = (previous + 1) >>> 0;
  const first = { seed, value: draw(seed) };
  if (!promptKey) return first;
  const prior = promptKey(draw(previous));
  if (promptKey(first.value) !== prior) return first;
  // Fixed questions and tight constraints must not stall the queue.
  for (let offset = 2; offset <= 32; offset++) {
    const seed = (previous + offset) >>> 0;
    const value = draw(seed);
    if (promptKey(value) !== prior) return { seed, value };
  }
  return first;
}
