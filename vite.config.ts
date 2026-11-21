import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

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

export default defineConfig({
  plugins: [
    react(),
    contentPlugin(),
    initialJsBudget(),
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
