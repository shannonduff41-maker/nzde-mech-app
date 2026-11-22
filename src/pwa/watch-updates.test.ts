import { afterEach, expect, test, vi } from 'vitest';

import { holdUpdate } from './update-guard';
import { applyUpdate, updateDeferred } from './update-messages';
import { watchUpdates } from './watch-updates';

afterEach(() => vi.unstubAllGlobals());

function worker() {
  return Object.assign(new EventTarget(), {
    state: 'installed',
    postMessage: vi.fn(),
  });
}

async function setup() {
  const next = worker();
  const registration = Object.assign(new EventTarget(), {
    installing: next,
    waiting: next,
  });
  const workers = Object.assign(new EventTarget(), {
    controller: worker(),
    register: vi.fn().mockResolvedValue(registration),
  });
  vi.stubGlobal('navigator', { serviceWorker: workers });
  const show = vi.fn();
  const reload = vi.fn();
  const watcher = watchUpdates(navigator.serviceWorker, show, reload);
  await Promise.resolve();
  expect(show).toHaveBeenLastCalledWith('ready');

  return {
    ...watcher,
    next,
    reload,
    show,
    activate() {
      workers.controller = next;
      workers.dispatchEvent(new Event('controllerchange'));
    },
    defer() {
      const event = new MessageEvent('message', { data: updateDeferred });
      Object.defineProperty(event, 'source', { value: next });
      workers.dispatchEvent(event);
    },
  };
}

test('guards both the application of an update and the reload after activation', async () => {
  const update = await setup();
  const finishExam = holdUpdate();
  try {
    update.apply();
    expect(update.next.postMessage).not.toHaveBeenCalled();
  } finally {
    finishExam();
  }

  update.apply();
  update.apply();
  expect(update.next.postMessage).toHaveBeenCalledExactlyOnceWith(applyUpdate);
  const saveDraft = holdUpdate();
  try {
    update.activate();
    expect(update.reload).not.toHaveBeenCalled();
    expect(update.show).toHaveBeenLastCalledWith('reload');
    update.apply();
    expect(update.reload).not.toHaveBeenCalled();
  } finally {
    saveDraft();
  }
  try {
    update.apply();
    expect(update.reload).toHaveBeenCalledOnce();
  } finally {
    update.dispose();
  }
});

test('a controller change elsewhere never reloads this tab without consent', async () => {
  const update = await setup();
  try {
    update.activate();
    expect(update.reload).not.toHaveBeenCalled();
    expect(update.show).toHaveBeenLastCalledWith('reload');
    update.apply();
    expect(update.reload).toHaveBeenCalledOnce();
  } finally {
    update.dispose();
  }
});

test('a deferred update can be retried and reloads once the chosen worker activates', async () => {
  const update = await setup();
  try {
    update.apply();
    update.defer();
    expect(update.show).toHaveBeenLastCalledWith('other-tab');
    expect(update.reload).not.toHaveBeenCalled();
    update.apply();
    update.activate();
    expect(update.reload).toHaveBeenCalledOnce();
  } finally {
    update.dispose();
  }
});
