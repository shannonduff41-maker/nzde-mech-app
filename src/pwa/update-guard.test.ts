import { renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import {
  holdUpdate,
  isUpdateBlocked,
  useUpdateBlocked,
  useUpdateGuard,
} from './update-guard';

test('every active session must release its guard before an update is safe', () => {
  const finishExam = holdUpdate();
  const saveDraft = holdUpdate();
  try {
    expect(isUpdateBlocked()).toBe(true);
    finishExam();
    finishExam();
    expect(isUpdateBlocked()).toBe(true);
    saveDraft();
    expect(isUpdateBlocked()).toBe(false);
  } finally {
    finishExam();
    saveDraft();
  }
});

test('reacts to unsaved changes, saving and unmounting', () => {
  const view = renderHook(
    ({ dirty }) => {
      useUpdateGuard(dirty);
      return useUpdateBlocked();
    },
    { initialProps: { dirty: false }, reactStrictMode: true },
  );
  expect(view.result.current).toBe(false);
  view.rerender({ dirty: true });
  expect(view.result.current).toBe(true);
  view.rerender({ dirty: false });
  expect(view.result.current).toBe(false);
  view.rerender({ dirty: true });
  view.unmount();
  expect(isUpdateBlocked()).toBe(false);
});
