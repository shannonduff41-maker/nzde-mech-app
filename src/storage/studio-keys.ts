const studioPrefix = 'studio:';

/** Select rows reserved for studio artefacts and rehearsal reviews. */
export function isStudioDraft(row: unknown) {
  return (
    !!row &&
    typeof row === 'object' &&
    'caseId' in row &&
    typeof row.caseId === 'string' &&
    row.caseId.startsWith(studioPrefix)
  );
}

/** Read the most recent edition of each studio artefact after edits or a backup merge. */
export function latestStudioDrafts<
  T extends {
    caseId: string;
    artefactId: string;
    updatedAt: string;
    id: number;
  },
>(drafts: readonly T[]) {
  const latest = new Map<string, T>();
  for (const draft of drafts) {
    const key = studioDraftKey(draft.caseId, draft.artefactId);
    const saved = latest.get(key);
    if (
      !saved ||
      draft.updatedAt > saved.updatedAt ||
      (draft.updatedAt === saved.updatedAt && draft.id > saved.id)
    )
      latest.set(key, draft);
  }
  return latest;
}

export function studioDraftKey(caseId: string, artefactId: string) {
  return `${caseId}/${artefactId}`;
}

export function studioCaseId(paper: string, caseId: string) {
  return `${studioPrefix}${paper}:${caseId}`;
}
