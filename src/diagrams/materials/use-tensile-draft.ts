import { useEffect, useState } from 'react';

import { tensileMaterials } from './tensile-model';
import { z } from '../../content/schema/zod-browser';

const draftSchema = z.object({
  material: z.enum(tensileMaterials),
  trialNumber: z.int().min(1).max(0xffffffff),
  converted: z.boolean(),
  detail: z.boolean(),
  responses: z.record(z.string(), z.string()),
  checked: z.boolean(),
});

const initialDraft: z.infer<typeof draftSchema> = {
  material: 'steel',
  trialNumber: 1,
  converted: false,
  detail: false,
  responses: {},
  checked: false,
};

/** Keep the current lab trial and its answers on this device across reloads. */
export function useTensileDraft(seed: number) {
  const key = `diploma-mech.tensile-lab.v1.${String(seed)}`;
  const [draft, setDraft] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? draftSchema.parse(JSON.parse(saved)) : initialDraft;
    } catch {
      return initialDraft;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // The lab remains usable if the browser disables local storage.
    }
  }, [key, draft]);
  return [draft, setDraft] as const;
}
