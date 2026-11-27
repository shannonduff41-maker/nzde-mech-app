import { z } from 'zod';

import { Text } from './fields.ts';

export const CalculatorEntry = z.strictObject({
  mode: z.strictObject({
    angle: z.enum(['deg', 'rad']),
    display: z.enum(['norm', 'sci', 'eng']).optional(),
  }),
  keys: Text,
  result: Text,
});

export type CalculatorEntry = z.infer<typeof CalculatorEntry>;
