import { readCatalogue, pathFor } from './catalogue.ts';
import { measureCoverage } from './coverage.ts';
import { loadGenerators } from './generators.ts';
import { checkConstantUnits, checkReferences } from './references.ts';
import { readSources } from './source.ts';
import { checkTemplate } from './templates.ts';
import { prepareWorkedExample } from './worked-example.ts';

import type { Issue } from './source.ts';
import type { PreparedWorkedExample } from './worked-example.ts';

export { writeCoverage } from './coverage.ts';

/** Read, cross-check and verify the content tree, returning diagnostics and coverage together. */
export async function validateContent(root: string) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issue: Issue = (source, field, message, line = source.line(field)) => {
    const path = field.length ? field.map(String).join('.') : '<document>';
    errors.push(`content/${source.path}:${String(line)} [${path}] ${message}`);
  };
  const warn: Issue = (source, field, message, line = source.line(field)) => {
    warnings.push(
      `content/${source.path}:${String(line)} [${field.join('.')}] ${message}`,
    );
  };
  const { sources, contentVersion } = await readSources(root, issue);
  const catalogue = readCatalogue(sources, false, issue);
  const sample = readCatalogue(sources, true, issue);
  const [generators, sampleGenerators] = await Promise.all([
    loadGenerators(root, catalogue, contentVersion, issue),
    loadGenerators(root, sample, contentVersion, issue),
  ]);
  const workedExamples = new Map<
    string,
    Record<string, PreparedWorkedExample>
  >();
  const coverage = [catalogue, sample].flatMap((collection) => {
    const registry = collection.sample ? sampleGenerators : generators;
    const seeds = checkReferences(collection, registry, issue);
    const positions = new Map<string, number[]>();
    for (const { data } of collection.templates.values()) {
      const code = data.id.split('.')[0] ?? '';
      const counts = positions.get(code) ?? [];
      for (const { answer } of data.steps) {
        if (answer.type !== 'choice' || answer.multiple) continue;
        const index = answer.options.findIndex(
          ({ id }) => id === answer.correct[0],
        );
        counts[index] = (counts[index] ?? 0) + 1;
      }
      positions.set(code, counts);
    }
    for (const [code, counts] of positions) {
      const total = counts.reduce((sum, count) => sum + count, 0);
      const index = counts.findIndex((count) => count / total > 0.4);
      if (index >= 0)
        warnings.push(
          `${code}: ${String(counts[index])} of ${String(total)} single-answer choice steps have the correct option in authored position ${String(index + 1)} (more than 40%).`,
        );
    }
    if (checkConstantUnits(collection, issue)) {
      const constants = collection.constants?.data ?? {
        values: {},
        tables: {},
      };
      for (const [id, template] of collection.templates) {
        checkTemplate(
          template,
          constants,
          contentVersion,
          issue,
          seeds.get(id),
          collection.golden.get(
            pathFor(template.source, template.data.goldenCases),
          ),
          registry
            .get(id.split('.')[0] ?? '')
            ?.get(template.data.generator ?? '')?.data,
          warn,
        );
      }
    }
    if (!errors.length) {
      for (const { source, references } of collection.lessons.values()) {
        const examples: Record<string, PreparedWorkedExample> = {};
        for (const { kind, value, seed, count, line } of references) {
          if (kind !== 'template' || seed === undefined || count !== undefined)
            continue;
          const authored = collection.templates.get(value);
          if (!authored) continue;
          try {
            examples[`${value}:${String(seed)}`] = prepareWorkedExample(
              {
                ...authored.data,
                context: {
                  contentVersion,
                  constants: collection.constants?.data ?? {
                    values: {},
                    tables: {},
                  },
                  file: authored.source.path,
                  generator: registry
                    .get(value.split('.')[0] ?? '')
                    ?.get(authored.data.generator ?? '')?.data,
                },
              },
              seed,
            );
          } catch (error) {
            issue(
              source,
              ['WorkedExample', 'template'],
              error instanceof Error ? error.message : String(error),
              line,
            );
          }
        }
        workedExamples.set(source.path, examples);
      }
    }
    return measureCoverage(collection, issue);
  });
  const templates = catalogue.templates.size + sample.templates.size;
  const generatorFixtures = [
    ...generators.values(),
    ...sampleGenerators.values(),
  ].flatMap((paper) => [...paper.values()]);
  return {
    catalogue,
    sample,
    generators,
    sampleGenerators,
    workedExamples,
    contentVersion,
    coverage,
    errors,
    warnings,
    generatorFixtures,
    templates,
    files: [...sources.keys()],
  };
}
