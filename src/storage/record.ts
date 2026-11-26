import type { z } from 'zod';

/** Validate and canonicalise a study record so backups preserve its exact shape. */
export function parseRecord<Row>(schema: z.ZodType<Row>, record: Row) {
  const serialised = JSON.stringify(schema.parse(record));
  return schema.parse(JSON.parse(serialised));
}

/** The saved session changed or its review allowance was used in another tab. */
export class StudyDraftConflict extends Error {}
