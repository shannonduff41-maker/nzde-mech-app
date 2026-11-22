import { isUpdateBlocked } from './update-guard';
import { applyUpdate, updateDeferred } from './update-messages';

export type UpdateStatus =
  'idle' | 'ready' | 'applying' | 'other-tab' | 'reload';

/** Register the production worker and offer updates without taking over an active session. */
export function watchUpdates(
  workers: ServiceWorkerContainer,
  show: (status: UpdateStatus) => void,
  reload: () => void,
) {
  let registration: ServiceWorkerRegistration | undefined;
  let installing: ServiceWorker | null = null;
  let requested: ServiceWorker | null = null;
  let changed = false;
  let controller = workers.controller;
  let disposed = false;

  function offerWaiting() {
    if (requested?.state === 'redundant') {
      requested = null;
    }
    if (!changed && !requested) show(registration?.waiting ? 'ready' : 'idle');
  }

  function watchInstalling() {
    installing?.removeEventListener('statechange', offerWaiting);
    installing = registration?.installing ?? null;
    installing?.addEventListener('statechange', offerWaiting);
    offerWaiting();
  }

  function onControllerChange() {
    const next = workers.controller;
    if (next && next !== controller && (controller || next === requested)) {
      changed = true;
      if (next === requested && !isUpdateBlocked()) reload();
      else show('reload');
    }
    controller = next;
    requested = null;
  }

  function onMessage(event: MessageEvent<unknown>) {
    if (
      requested &&
      event.source === requested &&
      event.data === updateDeferred
    ) {
      requested = null;
      show('other-tab');
    }
  }

  function checkOnReturn() {
    if (document.visibilityState === 'visible')
      void registration?.update().catch(() => undefined);
  }

  workers.addEventListener('controllerchange', onControllerChange);
  workers.addEventListener('message', onMessage);
  document.addEventListener('visibilitychange', checkOnReturn);
  void workers
    .register('/sw.js', { updateViaCache: 'none' })
    .then((result) => {
      if (disposed) return;
      registration = result;
      result.addEventListener('updatefound', watchInstalling);
      watchInstalling();
    })
    .catch(() => undefined);

  return {
    apply() {
      if (disposed || isUpdateBlocked() || requested) return;
      if (changed) {
        reload();
        return;
      }
      const waiting = registration?.waiting;
      if (waiting) {
        requested = waiting;
        show('applying');
        waiting.postMessage(applyUpdate);
      }
    },
    dispose() {
      disposed = true;
      workers.removeEventListener('controllerchange', onControllerChange);
      workers.removeEventListener('message', onMessage);
      document.removeEventListener('visibilitychange', checkOnReturn);
      registration?.removeEventListener('updatefound', watchInstalling);
      installing?.removeEventListener('statechange', offerWaiting);
    },
  };
}
