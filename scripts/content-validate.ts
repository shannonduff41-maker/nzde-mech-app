import { mkdir, writeFile } from 'node:fs/promises';

import { contentJsonSchemas } from '../src/content/schema/json-schema.ts';

const schemaDirectory = new URL('../reports/schema/', import.meta.url);
const schemas = contentJsonSchemas();

await mkdir(schemaDirectory, { recursive: true });
await Promise.all(
  schemas.map(({ fileName, schema }) =>
    writeFile(
      new URL(fileName, schemaDirectory),
      `${JSON.stringify(schema, null, 2)}\n`,
    ),
  ),
);

console.log(
  `Exported ${schemas.length.toString()} JSON Schemas to reports/schema/.`,
);
console.log('No content to validate.');
