import { count, markResult } from './lesson-schema';
import { response } from './schema';
import { TemplateId } from '../content/schema/identifiers';
import { z } from '../content/schema/zod-browser';

export const practiceDraft = z.strictObject({
  templateId: TemplateId,
  seed: count.max(0xffffffff),
  responses: z.array(response),
  units: z.record(z.string(), z.string()),
  result: markResult.optional(),
});

export type PracticeDraft = z.infer<typeof practiceDraft>;
