import { useRef, useState } from 'react';

import { holdUpdate, useUpdateGuard } from '../../pwa/update-guard';
import { PracticeConflict } from '../../storage/practice';
import { studyRepositories } from '../../storage/repositories';

type Save = typeof studyRepositories.practice.save;

/** Serialise edits within the tab and surface failed saves without discarding answers. */
export function usePracticeSave(
  scope: string,
  version: string,
  initialText: string | undefined,
) {
  const [status, setStatus] = useState('');
  useUpdateGuard(
    status.startsWith('Could not save') ||
      status.startsWith('Practice changed'),
  );
  const lastSaved = useRef(initialText);
  const latestWrite = useRef(0);
  const writes = useRef(Promise.resolve(true));

  function save(draft: Parameters<Save>[3], attempt?: Parameters<Save>[4]) {
    const release = holdUpdate();
    const revision = ++latestWrite.current;
    setStatus('Saving…');
    const write = writes.current.then(async () => {
      try {
        lastSaved.current = await studyRepositories.practice.save(
          scope,
          version,
          lastSaved.current,
          draft,
          attempt,
        );
        if (revision === latestWrite.current)
          setStatus('Saved on this device.');
        return true;
      } catch (error) {
        if (revision === latestWrite.current) {
          setStatus(
            error instanceof PracticeConflict
              ? 'Practice changed in another tab. Copy any unsaved answers, then reload to resume.'
              : 'Could not save on this device. Try again.',
          );
        }
        return false;
      } finally {
        release();
      }
    });
    writes.current = write;
    return write;
  }

  return { save, status };
}
