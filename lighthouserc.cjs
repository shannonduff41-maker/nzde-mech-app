const { chromium } = require('@playwright/test');

module.exports = {
  ci: {
    collect: {
      chromePath: process.env.CHROME_PATH ?? chromium.executablePath(),
      startServerCommand:
        'pnpm exec vite preview --host 127.0.0.1 --port 4174 --strictPort',
      startServerReadyPattern: 'Local:',
      url: [
        'http://127.0.0.1:4174/',
        'http://127.0.0.1:4174/p/DE0000/m/m01/l/l01',
        'http://127.0.0.1:4174/p/DE4103/m/m01/l/l08',
        'http://127.0.0.1:4174/p/DE4103/m/m03/l/l01',
        'http://127.0.0.1:4174/practice/weak-spots',
        'http://127.0.0.1:4174/practice/DE0000.m01.l01',
        'http://127.0.0.1:4174/exam/DE0000/mock-a',
      ],
      puppeteerScript: './scripts/lighthouse-study.cjs',
      numberOfRuns: 3,
      settings: { throttlingMethod: 'simulate' },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'errors-in-console': ['error', { minScore: 1 }],
        'resource-summary:script:size': ['error', { maxNumericValue: 200_000 }],
      },
    },
    upload: { target: 'filesystem', outputDir: './reports/lighthouse' },
  },
};
