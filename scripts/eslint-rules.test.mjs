// @vitest-environment node

import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const eslint = new ESLint();
const randomMessage = 'Use seeded randomness instead of Math.random.';
const colourMessage = 'Use a colour token from src/diagrams/theme.ts.';

test.each([
  {
    name: 'Math.random in engine code',
    filePath: 'src/engine/lint-fixture.js',
    text: 'export const sample = Math.random();',
    messages: [randomMessage],
  },
  {
    name: 'both restrictions in a diagram',
    filePath: 'src/diagrams/mechanics/lint-fixture.js',
    text: "export const sample = Math['random']();\nexport const stroke = '#C41212';",
    messages: [randomMessage, colourMessage],
  },
  {
    name: 'a hex colour in a diagram stylesheet',
    filePath: 'src/diagrams/mechanics/lint-fixture.css',
    text: '.diagram { color: #c412; }',
    messages: [colourMessage],
  },
  {
    name: 'a hex colour in the diagram gallery',
    filePath: 'src/routes/dev/diagram-fixtures.tsx',
    text: 'export const fixture = <path stroke="#C41212" />;',
    messages: [colourMessage],
  },
])('rejects $name', async ({ filePath, text, messages }) => {
  const [result] = await eslint.lintText(text, { filePath });

  expect(result.errorCount).toBe(messages.length);
  expect(result.warningCount).toBe(0);
  expect(result.messages).toMatchObject(
    messages.map((message) => ({
      ruleId: 'no-restricted-syntax',
      severity: 2,
      message,
    })),
  );
});

test('accepts a diagram that uses a colour token and no unseeded randomness', async () => {
  const [result] = await eslint.lintText(
    'export const stroke = (diagramTheme) => diagramTheme.force;',
    { filePath: 'src/diagrams/mechanics/lint-fixture.js' },
  );

  expect(result.messages).toEqual([]);
});
