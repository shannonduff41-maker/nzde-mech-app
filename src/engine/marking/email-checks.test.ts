import { describe, expect, it } from 'vitest';

import { emailChecks } from './email-checks';

describe('fictional email structure', () => {
  it('recognises all six elements in a complete draft', () => {
    const draft =
      'Subject: Trial rack review\n\nKia ora Jules,\n\nI am writing to ask for a brief trial. The crew recorded delays. Could you approve use of the test bay?\n\nNgā mihi,\nAri';
    expect(
      emailChecks(draft, { min: 10, max: 50 }).map(({ pass }) => pass),
    ).toEqual([true, true, true, true, true, true]);
  });

  it('separates a later purpose from an early purpose and ignores an empty subject', () => {
    const draft =
      'Subject: \n\nHi Jules,\n\nThe crew tested the rack. Results are ready. I am writing to share them.\n\nAri';
    expect(
      emailChecks(draft, { min: 40, max: 80 }).map(({ pass }) => pass),
    ).toEqual([false, true, false, false, false, false]);
  });
});
