import { readFile } from 'node:fs/promises';

import { createCanvas, loadImage } from '@napi-rs/canvas';

import type { Plugin } from 'vite';

export const iconBackground = '#17706f';
export const touchIcon = 'apple-touch-icon.png';
export const manifestIcons = [
  { fileName: 'pwa-192.png', size: 192, purpose: 'any' },
  { fileName: 'pwa-512.png', size: 512, purpose: 'any' },
  { fileName: 'pwa-maskable-512.png', size: 512, purpose: 'maskable' },
];

async function renderIcons() {
  const svg = await readFile(
    new URL('./pwa-icon.svg', import.meta.url),
    'utf8',
  );
  const icons = [
    { fileName: touchIcon, size: 180, purpose: 'any' },
    ...manifestIcons,
  ];
  return Promise.all(
    icons.map(async ({ fileName, size, purpose }) => {
      // The SVG's unscaled artwork fits within a circle of radius 40% of its width.
      const artworkSize = purpose === 'maskable' ? size : size * 1.25;
      const dimension = String(artworkSize);
      const artwork = await loadImage(
        Buffer.from(
          svg.replace(
            'width="32" height="32"',
            `width="${dimension}" height="${dimension}"`,
          ),
        ),
      );
      const canvas = createCanvas(size, size);
      const context = canvas.getContext('2d', { alpha: false });
      context.fillStyle = iconBackground;
      context.fillRect(0, 0, size, size);
      const offset = (size - artworkSize) / 2;
      context.drawImage(artwork, offset, offset);
      const source = canvas.toBuffer('image/png');
      if (source.length >= 10_000)
        throw new Error(`${fileName} exceeds the icon budget.`);
      return { fileName, source };
    }),
  );
}

/** Serve the generated PNGs in dev and emit them before Workbox scans the build. */
export function pwaIcons(): Plugin {
  return {
    name: 'pwa-icons',
    async configureServer(server) {
      const icons = await renderIcons();
      server.middlewares.use((request, response, next) => {
        const icon = icons.find(
          ({ fileName }) => request.url === `/${fileName}`,
        );
        if (!icon) {
          next();
          return;
        }
        response.setHeader('Content-Type', 'image/png');
        response.end(icon.source);
      });
    },
    async generateBundle() {
      for (const icon of await renderIcons()) {
        this.emitFile({ type: 'asset', ...icon });
      }
    },
  };
}
