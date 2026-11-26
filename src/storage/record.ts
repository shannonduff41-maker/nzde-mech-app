import type { z } from 'zod';

/** Validate and canonicalise a study record so backups preserve its exact shape. */
export function parseRecord<Row>(schema: z.ZodType<Row>, record: Row) {
  const serialised = JSON.stringify(schema.parse(record));
  return schema.parse(JSON.parse(serialised));
}
