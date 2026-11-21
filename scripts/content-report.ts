import { mkdirSync, writeFileSync } from 'node:fs';

const reports = new URL('../reports/', import.meta.url);
mkdirSync(reports, { recursive: true });
writeFileSync(
  new URL('coverage.md', reports),
  '# Content coverage\n\nNo content to report.\n',
);
console.log('No content to report.');
