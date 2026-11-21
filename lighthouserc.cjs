const { chromium } = require('@playwright/test');

module.exports = {
  ci: {
    collect: {
      chromePath: process.env.CHROME_PATH ?? chromium.executablePath(),
      startServerCommand:
        'pnpm exec vite preview --host 127.0.0.1 --port 4174 --strictPort',
      startServerReadyPattern: 'Local:',
      url: ['http://127.0.0.1:4174/'],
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
