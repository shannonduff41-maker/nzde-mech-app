import { readCatalogue } from './catalogue.ts';
import { measureCoverage } from './coverage.ts';
import { checkConstantUnits, checkReferences } from './references.ts';
import { readSources } from './source.ts';
import { checkTemplate } from './templates.ts';

import type { Issue } from './source.ts';

export { writeCoverage } from './coverage.ts';

/** Read, cross-check and verify the content tree, returning diagnostics and coverage together. */
export async function validateContent(root: string) {
  const errors: string[] = [];
  const issue: Issue = (source, field, message, line = source.line(field)) => {
    const path = field.length ? field.map(String).join('.') : '<document>';
    errors.push(`content/${source.path}:${String(line)} [${path}] ${message}`);
  };
  const { sources, contentVersion } = await readSources(root, issue);
  const catalogue = readCatalogue(sources, false, issue);
  const sample = readCatalogue(sources, true, issue);
  const coverage = [catalogue, sample].flatMap((collection) => {
    const seeds = checkReferences(collection, issue);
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
        );
      }
    }
    return measureCoverage(collection, issue);
  });
  const templates = catalogue.templates.size + sample.templates.size;
  return {
    catalogue,
    contentVersion,
    coverage,
    errors,
    templates,
    files: [...sources.keys()],
  };
}
