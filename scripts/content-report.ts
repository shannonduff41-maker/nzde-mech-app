import { resolve } from 'node:path';

import {
  validateContent,
  writeCoverage,
} from '../src/content/pipeline/index.ts';

const { coverage, errors } = await validateContent(resolve('content'));
await writeCoverage(resolve('reports'), coverage, true);
console.log('Wrote reports/coverage.md and reports/coverage.json.');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}
