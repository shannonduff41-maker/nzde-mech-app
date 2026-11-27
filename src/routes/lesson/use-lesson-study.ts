import { useEffect, useRef, useState } from 'react';

import { holdUpdate } from '../../pwa/update-guard';

import type { ProgressPatch } from '../../storage/lesson';
import type { RefObject } from 'react';

const getStorage = () =>
  import('../../storage/lesson').then(({ lessonStorage }) => lessonStorage);
export const problemDraftId = 'lesson-problem-report';

type Study = {
  completed: boolean;
  bookmarked: boolean;
  note: string;
  report: string;
};

export function useLessonStudy(
  id: string,
  root: RefObject<HTMLElement | null>,
  hash: string,
) {
  const [study, setStudy] = useState<Study>();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(0);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const panel = element.closest<HTMLElement>('[data-study-scroll]');
    const scroller =
      panel && !window.matchMedia('(min-width: 48rem)').matches
        ? panel
        : window;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: number | undefined;

    function flushScroll() {
      clearTimeout(timer);
      if (pending === undefined) return;
      const scrollPosition = pending;
      pending = undefined;
      void getStorage()
        .then((storage) => storage.updateProgress(id, { scrollPosition }))
        .catch(() => {
          if (active) setError(true);
        });
    }
    const scrollPosition = () =>
      Math.max(
        0,
        'scrollY' in scroller ? scroller.scrollY : scroller.scrollTop,
      );

    function onScroll() {
      pending = scrollPosition();
      clearTimeout(timer);
      timer = setTimeout(flushScroll, 120);
    }

    const frame = requestAnimationFrame(() => {
      if (!active) return;
      void getStorage()
        .then((storage) =>
          Promise.all([
            storage.updateProgress(id),
            storage.getNote(id),
            storage.getDraft(id, problemDraftId),
          ]),
        )
        .then(([progress, note, report]) => {
          if (!active) return;
          setStudy({
            completed: !!progress.completed,
            bookmarked: note?.bookmarked ?? false,
            note: note?.text ?? '',
            report: report?.text ?? '',
          });
          const position = scrollPosition();
          if (!hash && position === 0 && progress.scrollPosition > 0)
            scroller.scrollTo(0, progress.scrollPosition);
          scroller.addEventListener('scroll', onScroll, { passive: true });
          if (!hash && position > 0 && position !== progress.scrollPosition)
            onScroll();
          window.addEventListener('pagehide', flushScroll);
        })
        .catch(() => {
          if (active) setError(true);
        });
    });
    return () => {
      cancelAnimationFrame(frame);
      active = false;
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flushScroll);
      flushScroll();
    };
  }, [id, root, hash]);

  async function save(
    action: (
      storage: Awaited<ReturnType<typeof getStorage>>,
    ) => Promise<unknown>,
  ) {
    const release = holdUpdate();
    setSaving((count) => count + 1);
    setError(false);
    try {
      await action(await getStorage());
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      release();
      setSaving((count) => count - 1);
    }
  }

  async function saveProgress(patch: ProgressPatch) {
    const saved = await save((storage) => storage.updateProgress(id, patch));
    if (saved && patch.complete)
      setStudy((current) => current && { ...current, completed: true });
    return saved;
  }

  const bookmarkBusy = useRef(false);

  return {
    study,
    error,
    saving: saving > 0,
    saveProgress,
    toggleBookmark: async () => {
      if (!study || bookmarkBusy.current) return;
      bookmarkBusy.current = true;
      const bookmarked = !study.bookmarked;
      const saved = await save((storage) =>
        storage.updateNote(id, { bookmarked }),
      );
      if (saved) setStudy((current) => current && { ...current, bookmarked });
      bookmarkBusy.current = false;
    },
    updateText: async (field: 'note' | 'report', text: string) => {
      setStudy((current) => current && { ...current, [field]: text });
      await save((storage) =>
        field === 'note'
          ? storage.updateNote(id, { text })
          : storage.saveDraft(id, problemDraftId, text),
      );
    },
  };
}
