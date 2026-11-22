let pendingPersistence: Promise<boolean> | undefined;
const requestedKey = 'diploma-mech.persistence-requested';

function storageManager() {
  const browser: { navigator?: { storage?: Partial<StorageManager> } } =
    globalThis;
  return browser.navigator?.storage;
}

/** Ask once per device after a successful study write, or once per session if preferences are blocked. */
export function requestPersistence(): Promise<boolean> {
  pendingPersistence ??= (async () => {
    const manager = storageManager();
    if (!manager?.persist) return false;
    try {
      if (localStorage.getItem(requestedKey))
        return (await manager.persisted?.()) ?? false;
    } catch {
      // The persistence request can still work without localStorage.
    }
    try {
      localStorage.setItem(requestedKey, 'true');
    } catch {
      // The in-memory promise still prevents repeated requests in this session.
    }
    try {
      return await manager.persist();
    } catch {
      return false;
    }
  })();
  return pendingPersistence;
}

/** Read the browser's origin-wide storage estimate. Missing values represent unavailable information. */
export async function getStorageUsage() {
  const manager = storageManager();
  const [estimate, persistent] = await Promise.allSettled([
    manager?.estimate?.(),
    manager?.persisted?.(),
  ]);
  return {
    ...(estimate.status === 'fulfilled' ? estimate.value : undefined),
    persistent:
      persistent.status === 'fulfilled' ? persistent.value : undefined,
  };
}

const byteFormatter = new Intl.NumberFormat('en-NZ', {
  maximumFractionDigits: 1,
});

/** Format storage estimates in decimal units, as reported by the browser. */
export function formatStorageBytes(bytes: number) {
  if (bytes >= 1e9) return `${byteFormatter.format(bytes / 1e9)} GB`;
  if (bytes >= 1e6) return `${byteFormatter.format(bytes / 1e6)} MB`;
  if (bytes >= 1e3) return `${byteFormatter.format(bytes / 1e3)} kB`;
  return `${byteFormatter.format(bytes)} B`;
}
