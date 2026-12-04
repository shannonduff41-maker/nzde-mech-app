import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import remarkFrontmatter from 'remark-frontmatter';
import remarkMath from 'remark-math';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import ts from 'typescript';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { parse } from 'yaml';

const wording =
  /\b(?:open\s+polytechnic|nzde|nz261204|diplomas?|dipmech|programme|level[\s-]+6|de\d{4}d?|credits?)\b/iu;
const providerAbbreviation = /\bOP\b/u;
const parser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkMath)
  .use(remarkMdx);
const id = /^DE\d{4}d?(?:\.[\w-]+)*$/iu;
const referenceKeys = new Set([
  'id',
  'code',
  'paper',
  'lesson',
  'modules',
  'skills',
  'outcomes',
  'prerequisites',
  'template',
  'templates',
  'pool',
  'fixLesson',
  'topic',
]);
const pathKeys = new Set([
  'file',
  'formulaSheet',
  'goldenCases',
  'href',
  'src',
  'url',
]);

// These constants are persisted interfaces shared with installed copies.
const technical = {
  'src/storage/database-info.ts': ['diploma-mech'],
  'src/storage/backup-format.ts': ['diploma-mech-backup'],
  'src/storage/browser-storage.ts': ['diploma-mech.persistence-requested'],
  'src/pwa/update-messages.ts': [
    'diploma-mech:apply-update',
    'diploma-mech:update-deferred',
  ],
  'src/ui/theme.ts': ['diploma-mech.theme'],
  'src/diagrams/materials/use-tensile-draft.ts': [
    'diploma-mech.tensile-lab.v1.',
  ],
  'src/router.tsx': ['DE0000'],
  'src/routes/study-index.tsx': ['/p/DE0000'],
};

export function findProhibitedWording(value) {
  const text = value.normalize('NFKC');
  return wording.exec(text)?.[0] ?? providerAbbreviation.exec(text)?.[0];
}

function* dataText(value, key) {
  if (typeof value === 'string') {
    if (referenceKeys.has(key) && id.test(value)) return;
    if (
      pathKeys.has(key) &&
      /^(?:https?:\/\/|\.?\.?\/|content\/|[\w-]+\.mdx$)/u.test(value)
    )
      return;
    yield value;
  } else if (Array.isArray(value)) {
    for (const item of value) yield* dataText(item, key);
  } else if (value && typeof value === 'object') {
    for (const [field, content] of Object.entries(value))
      yield* dataText(content, field);
  }
}

function codeText(file, code) {
  const values = [];
  const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  function read(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateLiteralToken(node) ||
      ts.isJsxText(node)
    ) {
      const value = node.text;
      const parent = node.parent;
      if (ts.isJsxAttribute(parent) && pathKeys.has(parent.name.getText(tree)))
        return;
      if (
        ts.isPropertyAssignment(parent) &&
        pathKeys.has(parent.name.getText(tree)) &&
        value.startsWith('/')
      )
        return;
      if (!technical[file]?.includes(value)) values.push(value);
    }
    ts.forEachChild(node, read);
  }
  read(tree);
  return values;
}

function prose(node) {
  if ('children' in node) return node.children.map(prose).join('');
  return node.value ?? node.alt ?? '';
}

function mdxText(source) {
  const values = [];
  visit(parser.parse(source), (node) => {
    if (node.type === 'yaml') values.push(...dataText(parse(node.value)));
    if (
      [
        'text',
        'paragraph',
        'heading',
        'inlineCode',
        'code',
        'inlineMath',
        'math',
        'image',
        'definition',
        'link',
      ].includes(node.type)
    ) {
      values.push(prose(node), node.title ?? '');
    }
    if (
      node.type === 'mdxJsxFlowElement' ||
      node.type === 'mdxJsxTextElement'
    ) {
      for (const attribute of node.attributes) {
        if (typeof attribute.value === 'string') {
          values.push(...dataText(attribute.value, attribute.name));
        } else if (attribute.value?.value) {
          values.push(
            ...codeText('expression.ts', `(${attribute.value.value})`),
          );
        }
      }
    }
  });
  return values;
}

export function visibleText(file, source) {
  if (/\.(?:json|webmanifest)$/u.test(file))
    return [...dataText(JSON.parse(source))];
  if (file.endsWith('.mdx')) return mdxText(source);
  if (file.endsWith('.css')) {
    const css = source.replace(/\/\*[^]*?\*\//gu, '');
    return [...css.matchAll(/\bcontent\s*:\s*([^;}]+)/gu)].map(
      (match) => match[1],
    );
  }
  if (/\.(?:html|svg)$/u.test(file)) {
    return [
      source
        .replace(/<!--[^]*?-->/gu, '')
        .replaceAll('&nbsp;', ' ')
        .replace(/&#(x[\da-f]+|\d+);/giu, (entity, digits) => {
          const value =
            digits.startsWith('x') || digits.startsWith('X')
              ? Number.parseInt(digits.slice(1), 16)
              : Number(digits);
          return value <= 0x10ffff ? String.fromCodePoint(value) : entity;
        })
        .replace(/\b(?:href|src)=(?:"[^"]*"|'[^']*')/gu, ''),
    ];
  }
  return codeText(file, source);
}

export async function checkVisibleText(root = process.cwd()) {
  const files = ['index.html', 'vite.config.ts'];
  for (const folder of ['content', 'src', 'public']) {
    const entries = await readdir(join(root, folder), {
      recursive: true,
      withFileTypes: true,
    });
    for (const { name, parentPath } of entries) {
      const file = relative(root, join(parentPath, name)).split(sep).join('/');
      if (
        name === 'id-migrations.json' ||
        file.startsWith('src/content/pipeline/') ||
        /\.(?:test|golden|d)\./u.test(name)
      )
        continue;
      if (/\.(?:mdx|json|ts|tsx|html|svg|css|webmanifest)$/u.test(name))
        files.push(file);
    }
  }
  const failures = [];
  for (const file of files.sort()) {
    const matches = new Set(
      visibleText(file, await readFile(join(root, file), 'utf8'))
        .map(findProhibitedWording)
        .filter(Boolean),
    );
    for (const match of matches)
      failures.push(`${file}: learner-facing wording contains "${match}".`);
  }
  if (failures.length) throw new Error(failures.join('\n'));
  return files.length;
}
