import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

import { build, preview } from 'vite';

const mediaTypes = new Map([
  ['.html', 'text/html'],
  ['.css', 'text/css'],
  ['.js', 'text/javascript'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.webmanifest', 'application/manifest+json'],
]);
const buildMarker = 'pwa-update-test';

/** Build a distinct production shell and serve both releases at one origin. */
export async function pwaDeployment(outDir: string) {
  await build({
    logLevel: 'warn',
    build: { outDir },
    define: { __CONTENT_VERSION__: JSON.stringify(buildMarker) },
    plugins: [
      {
        name: 'pwa-update-test-marker',
        transformIndexHtml: () => [
          { tag: 'meta', attrs: { name: 'release', content: buildMarker } },
        ],
      },
    ],
  });

  let deployed = false;
  const server = await preview({
    preview: { host: '127.0.0.1', port: 0 },
    plugins: [
      {
        name: 'pwa-update-test-deployment',
        configurePreviewServer({ middlewares }) {
          // Swap the deployment behind the same URL, including the worker URL.
          middlewares.use((request, response, next) => {
            if (!deployed) {
              next();
              return;
            }
            const url = new URL(request.url ?? '/', 'http://localhost');
            const root = resolve(outDir);
            const documentRequest =
              request.headers.accept?.includes('text/html');
            const path = resolve(
              root,
              documentRequest ? 'index.html' : `.${url.pathname}`,
            );
            if (!path.startsWith(root + sep)) {
              response.writeHead(404).end();
              return;
            }
            void readFile(path).then(
              (bytes) => {
                response
                  .writeHead(200, {
                    'Content-Type':
                      mediaTypes.get(extname(path)) ??
                      'application/octet-stream',
                    'Cache-Control': 'no-store',
                  })
                  .end(bytes);
              },
              () => {
                response.writeHead(404).end();
              },
            );
          });
        },
      },
    ],
  });

  const address = server.httpServer.address();
  if (!address || typeof address === 'string') {
    await server.close();
    throw new Error('The PWA test server did not open a port.');
  }
  return {
    origin: `http://127.0.0.1:${String(address.port)}`,
    deploy() {
      deployed = true;
    },
    close: () => server.close(),
    buildMarker,
  };
}
