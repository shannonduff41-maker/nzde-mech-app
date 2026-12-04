// @vitest-environment node

import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { validateContent } from './index';
import { describeGenerator } from '../../engine/generators/harness.test-utils';
const content = await validateContent(
  resolve(import.meta.dirname, '../../../content'),
);
if (content.errors.length) throw new Error(content.errors.join('\n'));

it('discovers and verifies the standalone centroid generator in the real content tree', () => {
  expect(content.errors).toEqual([]);
  expect(content.files).toContain('_sample/generators/rect-centroid.ts');
  expect(
    [...content.generators.values()].some((registry) =>
      registry.has('rect-centroid'),
    ),
  ).toBe(false);
}, 30_000);

for (const { source, data, golden } of content.generatorFixtures) {
  describe(source.path, () => {
    const gen = { ...data, golden };
    describeGenerator(gen, { seeds: 1000 });
  });
}
