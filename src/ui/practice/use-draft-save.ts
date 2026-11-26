import { useRef, useState } from 'react';

import { holdUpdate, useUpdateGuard } from '../../pwa/update-guard';
import { StudyDraftConflict } from '../../storage/record';

export type SaveDraft<Draft, Completion> = (
  previous: string | undefined,
  draft: Draft,
  completion?: Completion,
) => Promise<string>;

export const saveFailed = 'Could not save on this device. Try again.';
const conflict =
  'This session changed. Copy any unsaved answers, then reload to resume.';

/** Serialise edits within the tab and surface failed saves without discarding answers. */
export function useDraftSave<Draft, Completion>(
  persist: SaveDraft<Draft, Completion>,
  initialText: string | undefined,
) {
  const [status, setStatus] = useState('');
  useUpdateGuard(status === saveFailed || status === conflict);
  const lastSaved = useRef(initialText);
  const latestWrite = useRef(0);
  const writes = useRef(Promise.resolve<string | undefined>(undefined));

  function save(draft: Draft, completion?: Completion) {
    const release = holdUpdate();
    const revision = ++latestWrite.current;
    setStatus('Saving…');
    const write = writes.current.then(async () => {
      try {
        lastSaved.current = await persist(lastSaved.current, draft, completion);
        if (revision === latestWrite.current)
          setStatus('Saved on this device.');
        return lastSaved.current;
      } catch (error) {
        if (revision === latestWrite.current) {
          setStatus(
            error instanceof StudyDraftConflict ? conflict : saveFailed,
          );
        }
        return undefined;
      } finally {
        release();
      }
    });
    writes.current = write;
    return write;
  }

  return { save, status };
}
