import css from '@eslint/css';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const scriptFiles = '**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}';
const typescriptFiles = '**/*.{ts,tsx,mts,cts}';

const unseededRandom = {
  selector:
    'MemberExpression[object.name="Math"]:matches([computed=false][property.name="random"], [computed=true][property.value="random"])',
  message: 'Use seeded randomness instead of Math.random.',
};

const hexColour = String.raw`/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/i`;
const diagramColourMessage = 'Use a colour token from src/diagrams/theme.ts.';

export default defineConfig(
  globalIgnores([
    'node_modules/',
    'dist/',
    'coverage/',
    '.lighthouseci/',
    'playwright-report/',
    'test-results/',
    'reports/',
  ]),
  {
    files: [scriptFiles],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
    plugins: { import: importPlugin },
    rules: {
      'import/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            ['parent', 'sibling', 'index'],
            'type',
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'no-restricted-syntax': ['error', unseededRandom],
    },
  },
  {
    files: [typescriptFiles],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.{jsx,tsx}'],
    extends: [jsxA11y.flatConfigs.recommended],
  },
  {
    files: [`src/diagrams/${scriptFiles}`, 'src/routes/dev/diagram*.{jsx,tsx}'],
    ignores: ['src/diagrams/theme.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        unseededRandom,
        {
          selector: `:matches(Literal[value=${hexColour}], TemplateElement[value.cooked=${hexColour}])`,
          message: diagramColourMessage,
        },
      ],
    },
  },
  {
    files: ['src/diagrams/**/*.css', 'src/routes/dev/diagram*.css'],
    plugins: { css },
    language: 'css/css',
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'Declaration Hash[value=/^(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i]',
          message: diagramColourMessage,
        },
      ],
    },
  },
);
