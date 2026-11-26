// @vitest-environment node
import { resolve } from 'node:path';

import { describe } from 'vitest';

import { validateContent } from './index.ts';
import { describeGenerator } from '../../engine/generators/harness.test-utils.ts';

const { errors, generatorFixtures } = await validateContent(
  resolve(import.meta.dirname, '../../../content'),
);
if (errors.length) throw new Error(errors.join('\n'));

for (const { source, data, golden } of generatorFixtures) {
  describe(source.path, () => {
    const gen = { ...data, golden };
    describeGenerator(gen, { seeds: 1000 });
  });
}
