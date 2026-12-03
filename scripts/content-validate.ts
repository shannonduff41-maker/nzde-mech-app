import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

import { validateContent } from '../src/content/pipeline/index.ts';
import { contentJsonSchemas } from '../src/content/schema/json-schema.ts';

const started = performance.now();
const schemaDirectory = resolve('reports/schema');
const schemas = contentJsonSchemas();

await mkdir(schemaDirectory, { recursive: true });
await Promise.all(
  schemas.map(({ fileName, schema }) =>
    writeFile(
      resolve(schemaDirectory, fileName),
      `${JSON.stringify(schema, null, 2)}\n`,
    ),
  ),
);

const { errors, warnings, generatorFixtures, templates } =
  await validateContent(resolve('content'));
for (const warning of warnings) console.warn(`Warning: ${warning}`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${String(templates)} templates and ${String(generatorFixtures.length)} generators over 500 seeds each, plus their golden fixtures, in ${((performance.now() - started) / 1000).toFixed(3)} s. Exported ${String(schemas.length)} JSON Schemas.`,
  );
}
