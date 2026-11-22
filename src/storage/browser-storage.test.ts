import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

test('requests persistence once per device and reports usage', async () => {
  const persist = vi.fn(() => Promise.resolve(true));
  const persisted = vi.fn(() => Promise.resolve(true));
  vi.stubGlobal('navigator', {
    storage: {
      persist,
      persisted,
      estimate: () => Promise.resolve({ usage: 75_000, quota: 1e9 }),
    },
  });
  const storage = await import('./browser-storage');
  await expect(
    Promise.all([storage.requestPersistence(), storage.requestPersistence()]),
  ).resolves.toEqual([true, true]);
  expect(persist).toHaveBeenCalledTimes(1);
  await expect(storage.getStorageUsage()).resolves.toEqual({
    usage: 75_000,
    quota: 1e9,
    persistent: true,
  });
  vi.resetModules();
  await expect(
    (await import('./browser-storage')).requestPersistence(),
  ).resolves.toBe(true);
  expect(persist).toHaveBeenCalledTimes(1);
});

test('handles browsers with no Storage Manager', async () => {
  vi.stubGlobal('navigator', {});
  const storage = await import('./browser-storage');
  await expect(storage.requestPersistence()).resolves.toBe(false);
  await expect(storage.getStorageUsage()).resolves.toEqual({
    persistent: undefined,
  });
});

test('handles blocked storage estimates, preferences and requests', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  vi.stubGlobal('navigator', {
    storage: {
      persist: () => Promise.reject(new Error('Blocked')),
      persisted: () => Promise.resolve(false),
      estimate: () => Promise.reject(new Error('Blocked')),
    },
  });
  const storage = await import('./browser-storage');
  await expect(storage.requestPersistence()).resolves.toBe(false);
  await expect(storage.getStorageUsage()).resolves.toEqual({
    persistent: false,
  });
});

test.each([
  [500, '500 B'],
  [1500, '1.5 kB'],
  [1.25e6, '1.3 MB'],
  [1e9, '1 GB'],
])('formats %d bytes as %s', async (bytes, label) => {
  expect((await import('./browser-storage')).formatStorageBytes(bytes)).toBe(
    label,
  );
});
