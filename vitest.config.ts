import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}', 'content/*/generators/**/*.ts'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts'],
        thresholds: {
          lines: 85,
          'src/engine/**': { lines: 95, branches: 90 },
          'src/engine/marking/**': { lines: 95, branches: 90 },
          'src/units/**': { lines: 95, branches: 90 },
        },
      },
    },
  }),
);
