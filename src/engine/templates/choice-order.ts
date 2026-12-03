import { seedFrom } from '../random.ts';

import type { AnswerSpec } from '../../content/schema/index.ts';

type Choice = Extract<AnswerSpec, { type: 'choice' }>;

/** Shuffle movable options into vacant positions, or replay a complete saved order. */
export function choiceOrder(answer: Choice, seed: number, saved?: string[]) {
  const byId = new Map(answer.options.map((option) => [option.id, option]));
  if (saved?.length === byId.size && new Set(saved).size === byId.size) {
    const replay = saved.flatMap((id) => byId.get(id) ?? []);
    if (replay.length === byId.size) return replay;
  }
  const movable = seedFrom('choice-options', seed).shuffle(
    answer.options.filter(({ fixed }) => !fixed),
  );
  let next = 0;
  return answer.options.map((option) =>
    option.fixed ? option : (movable[next++] ?? option),
  );
}
