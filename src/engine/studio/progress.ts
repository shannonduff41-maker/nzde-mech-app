import { z } from '../../content/schema/zod-browser.ts';

const artefact = z
  .strictObject({
    text: z.string(),
    submitted: z.boolean(),
    band: z.int().min(0).max(4).optional(),
  })
  .refine(({ text, submitted, band }) =>
    submitted ? !!text.trim() : band === undefined,
  );

const rehearsal = z.strictObject({
  observed: z.string().trim().min(1),
  improvement: z.string().trim().min(1),
  band: z.int().min(0).max(4),
});

export type ArtefactDraft = z.infer<typeof artefact>;
export type RehearsalReview = z.infer<typeof rehearsal>;

function readJson(text: string | undefined): unknown {
  try {
    return text === undefined ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function readArtefact(text: string | undefined) {
  return artefact.safeParse(readJson(text)).data;
}

export function readRehearsal(text: string | undefined) {
  return rehearsal.safeParse(readJson(text)).data;
}

export interface StudioRequirements {
  cases: { id: string; artefacts: string[] }[];
  rehearsal: boolean;
}

/** Evaluate one whole fictional case and, where required, one reflective rehearsal. */
export function studioProgress(
  requirements: StudioRequirements,
  load: (caseId: string, artefactId: string) => string | undefined,
) {
  const cases = requirements.cases.map(({ id, artefacts }) => ({
    id,
    total: artefacts.length,
    qualified: artefacts.filter((artefact) => {
      const band = readArtefact(load(id, artefact))?.band;
      return band !== undefined && band < 2;
    }).length,
  }));
  const caseComplete = cases.some(
    ({ total, qualified }) => total > 0 && total === qualified,
  );
  const rehearsalComplete = !!readRehearsal(load('rehearsal', 'self-review'));
  return {
    cases,
    caseComplete,
    rehearsalComplete,
    studioComplete:
      caseComplete && (!requirements.rehearsal || rehearsalComplete),
  };
}
