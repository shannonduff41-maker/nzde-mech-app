import { count, markResult, response } from './lesson-schema';
import { ModuleId, TemplateId } from '../content/schema/identifiers';
import { z } from '../content/schema/zod-browser';

export const practiceDraft = z.strictObject({
  templateId: TemplateId,
  fixIt: z.string().min(1).optional(),
  seed: count.max(0xffffffff),
  responses: z.array(response),
  units: z.record(z.string(), z.string()),
  result: markResult.optional(),
  ahead: z.boolean().optional(),
  aheadFrom: ModuleId.optional(),
});

export type PracticeDraft = z.infer<typeof practiceDraft>;
