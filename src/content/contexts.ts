import type { Contexts } from './schema/index.ts';
import type { z } from 'zod';

type Contextual = { contexts?: z.infer<typeof Contexts> | undefined };

/** Apply the learner’s context preference to a bank of questions. */
export function allowsContext(item: Contextual, showRailContext: boolean) {
  return showRailContext || item.contexts?.includes('rail') !== true;
}
