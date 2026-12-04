import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import { initialJsBudget } from './scripts/initial-js-budget';
import { checkVisibleText } from './scripts/lint-visible-text.mjs';
import {
  iconBackground,
  manifestIcons,
  pwaIcons,
  touchIcon,
} from './scripts/pwa-icons';
import { contentPlugin } from './src/content/vite-plugin-content';
import { lessonComponents, lessonMdx } from './src/content/vite-plugin-mdx';
import vercel from './vercel.json';

const cspHeader = vercel.headers
  .flatMap(({ headers }) => headers)
  .find(({ key }) => key === 'Content-Security-Policy');

if (!cspHeader?.value)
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
  build: {
    assetsInlineLimit: (file) =>
      /\.(?:woff2?|ttf)$/u.test(file) ? false : undefined,
  },
  worker: { format: 'es' },
  resolve: { alias: { '@lesson': lessonComponents } },
  plugins: [
    {
      name: 'mechstudy-visible-text',
      apply: 'build',
      async buildStart() {
        const files = await checkVisibleText(
          fileURLToPath(new URL('./', import.meta.url)),
        );
        this.info(
          `Learner-facing wording checked in ${String(files)} source files.`,
        );
      },
    },
    lessonMdx(),
    react(),
    contentPlugin(),
    initialJsBudget(),
    pwaIcons(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'MechStudy',
        short_name: 'MechStudy',
        theme_color: iconBackground,
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: manifestIcons.map(({ fileName, size, purpose }) => ({
          src: `/${fileName}`,
          sizes: `${String(size)}x${String(size)}`,
          type: 'image/png',
          purpose,
        })),
      },
      injectManifest: {
        // Include lazy routes and all emitted paper payloads, plus their dependencies.
        globPatterns: [
          'index.html',
          'assets/**/*',
          'fonts/**/*.{woff,woff2}',
          'favicon.svg',
          touchIcon,
          ...manifestIcons.map(({ fileName }) => fileName),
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
