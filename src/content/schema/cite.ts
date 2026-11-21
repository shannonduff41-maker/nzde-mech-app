import { z } from 'zod';

import { Text } from './fields.ts';
import { Slug } from './identifiers.ts';

export const Cite = z.strictObject({
  book: Slug,
  chapter: Text.optional(),
  section: Text.optional(),
  pages: Text.optional(),
  note: Text.optional(),
});

export type Cite = z.infer<typeof Cite>;
