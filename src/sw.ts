/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core';
import { createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';

import { applyUpdate, updateDeferred } from './pwa/update-messages';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Parameters<typeof precacheAndRoute>[0];
};

precacheAndRoute(self.__WB_MANIFEST);
registerRoute(
  ({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate',
  createHandlerBoundToURL('/index.html'),
);
clientsClaim();

self.addEventListener('message', (event) => {
  if (event.data !== applyUpdate) return;
  const sender = event.source;
  if (!sender || !('id' in sender)) return;
  event.waitUntil(
    (async () => {
      // Activation retires the old build's assets. A different tab may still need them.
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      if (windows.length === 1 && windows[0]?.id === sender.id) {
        await self.skipWaiting();
      } else {
        sender.postMessage(updateDeferred);
      }
    })(),
  );
});
