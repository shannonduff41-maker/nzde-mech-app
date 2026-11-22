import { useLayoutEffect, useSyncExternalStore } from 'react';

let holds = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener();
}

/** Read the guard synchronously immediately before activation or reload. */
export function isUpdateBlocked() {
  return holds > 0;
}

/** Block updates until the returned release function is called after saving or discarding work. */
export function holdUpdate() {
  let released = false;
  holds += 1;
  if (holds === 1) notify();
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    if (holds === 0) notify();
  };
}

/** Keep updates blocked while this mounted session is running or has unsaved work. */
export function useUpdateGuard(blocked: boolean) {
  useLayoutEffect(() => (blocked ? holdUpdate() : undefined), [blocked]);
}

/** Subscribe to changes in update safety. */
export function useUpdateBlocked() {
  return useSyncExternalStore(subscribe, isUpdateBlocked);
}
