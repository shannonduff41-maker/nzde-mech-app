import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import { initialJsBudget } from './scripts/initial-js-budget';
import { contentPlugin } from './src/content/vite-plugin-content';
import vercel from './vercel.json';

const cspHeader = vercel.headers
  .flatMap(({ headers }) => headers)
  .find(({ key }) => key === 'Content-Security-Policy');

if (!cspHeader)
  throw new Error('vercel.json must define a Content-Security-Policy header.');

// Browsers only enforce frame-ancestors when it is delivered as an HTTP header.
const cspMeta = cspHeader.value
  .split('; ')
  .filter((directive) => !directive.startsWith('frame-ancestors '))
  .join('; ');

const contentRoot = fileURLToPath(new URL('./content/', import.meta.url));
const contentHash = createHash('sha256');
const contentPaths = readdirSync(contentRoot, {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile())
  .map((entry) =>
    relative(contentRoot, join(entry.parentPath, entry.name))
      .split(sep)
      .join('/'),
  )
  .sort();
for (const path of contentPaths) {
  const bytes = readFileSync(join(contentRoot, path));
  contentHash.update(JSON.stringify([path, bytes.length])).update(bytes);
}

export default defineConfig({
  define: { __CONTENT_VERSION__: JSON.stringify(contentHash.digest('hex')) },
  plugins: [
    react(),
    contentPlugin(),
    initialJsBudget(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Diploma Mech',
        short_name: 'DipMech',
        theme_color: '#17706f',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [192, 512].map((size) => ({
          src: `/pwa-${String(size)}.svg`,
          sizes: `${String(size)}x${String(size)}`,
          type: 'image/svg+xml',
          purpose: 'any maskable',
        })),
      },
      injectManifest: {
        // Include lazy routes and all emitted paper payloads, plus their dependencies.
        globPatterns: [
          'index.html',
          'assets/**/*',
          'fonts/**/*.{woff,woff2}',
          'favicon.svg',
        ],
      },
    }),
    {
      name: 'production-content-security-policy',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler() {
          return [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content: cspMeta,
              },
              injectTo: 'head-prepend',
            },
          ];
        },
      },
    },
  ],
});
