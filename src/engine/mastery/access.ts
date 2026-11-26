export type UnlockStatus =
  'locked' | 'available' | 'in-progress' | 'mastered' | 'needs-refresh';

export interface UnlockState {
  status: UnlockStatus;
  reasons: readonly string[];
}

export const available: UnlockState = { status: 'available', reasons: [] };

/** Identify the module containing a template. */
export function templateModule(templateId: string): string {
  return templateId.split('.t.', 1)[0] ?? '';
}

/** Apply the study-ahead preference while retaining the underlying lock reasons. */
export function studyAccess(state: UnlockState, studyAhead: boolean) {
  const locked = state.status === 'locked';
  return {
    ...state,
    blocked: locked && !studyAhead,
    ahead: locked && studyAhead,
  };
}

export const openStudyAccess = studyAccess(available, false);
