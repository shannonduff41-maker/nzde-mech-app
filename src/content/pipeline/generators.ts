import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { z } from 'zod';

import {
  checkGenerated,
  checkGeneratorGolden,
} from '../../engine/generators/accuracy.ts';
import { Slug } from '../schema/identifiers.ts';
import { Difficulty } from '../schema/question.ts';

import type { Catalogue } from './catalogue.ts';
import type { Issue, Located } from './source.ts';
import type { GoldenCases } from '../../engine/generators/accuracy.ts';
import type { RegisteredGenerator } from '../../engine/generators/index.ts';

const GeneratorModule = z.object({
  generator: z.custom<RegisteredGenerator>(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      'id' in value &&
      Slug.safeParse(value.id).success &&
      'sample' in value &&
      typeof value.sample === 'function' &&
      'fromFixture' in value &&
      typeof value.fromFixture === 'function',
    'Export a named generator created with defineGenerator and a valid generator ID.',
  ),
});

type AuthoredGenerator = Located<RegisteredGenerator> & {
  golden: z.infer<typeof GoldenCases>;
};

export type LoadedGenerators = Map<string, Map<string, AuthoredGenerator>>;

/** Load authored TypeScript, index exported IDs by paper and verify every registered generator. */
export async function loadGenerators(
  root: string,
  catalogue: Catalogue,
  contentVersion: string,
  issue: Issue,
): Promise<LoadedGenerators> {
  const papers: LoadedGenerators = new Map();
  for (const [source, paper] of catalogue.generatorFiles) {
    if (paper && !catalogue.papers.has(paper)) {
      issue(
        source,
        [],
        `Generator's paper "${paper}" has no valid paper.json.`,
      );
      continue;
    }
    const url = pathToFileURL(resolve(root, source.path));
    url.searchParams.set('content', contentVersion);
    try {
      const module: unknown = await import(url.href);
      const { generator } = GeneratorModule.parse(module);
      let registry = papers.get(paper);
      if (!registry)
        papers.set(paper, (registry = new Map<string, AuthoredGenerator>()));
      const previous = registry.get(generator.id);
      if (previous) {
        issue(
          source,
          ['generator', 'id'],
          `Duplicate generator ID "${generator.id}" already declared in content/${previous.source.path}.`,
        );
        continue;
      }
      const fixturePath = source.path.replace(/\.ts$/u, '.golden.json');
      const fixture = catalogue.golden.get(fixturePath);
      if (!fixture) {
        issue(
          source,
          [],
          `Generator "${generator.id}" requires a valid golden fixture at content/${fixturePath}.`,
        );
        continue;
      }
      registry.set(generator.id, {
        source,
        data: generator,
        golden: fixture.data,
      });
      for (const [index, data] of fixture.data.entries()) {
        try {
          checkGeneratorGolden(generator, data, index);
        } catch (error) {
          issue(
            fixture.source,
            [index],
            error instanceof Error ? error.message : String(error),
          );
        }
      }
      for (let seed = 1; seed <= 500; seed++) {
        for (const difficulty of Difficulty.options)
          checkGenerated(generator, seed, difficulty);
      }
    } catch (error) {
      issue(
        source,
        ['generator'],
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return papers;
}
