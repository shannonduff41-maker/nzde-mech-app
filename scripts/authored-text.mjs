import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import ts from 'typescript';

function* strings(value) {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) {
    for (const entry of value) yield* strings(entry);
  } else if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) yield* strings(entry);
  }
}

function* codeStrings(node) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
    yield node.text;
  } else {
    for (const child of node.getChildren()) yield* codeStrings(child);
  }
}

/** Read authored prose, including questions and flash cards, without checking schema keys. */
export async function* authoredText(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  for (const { name, parentPath } of entries) {
    if (name.endsWith('.golden.json')) continue;
    const file = join(parentPath, name);
    if (name.endsWith('.json')) {
      const data = JSON.parse(await readFile(file, 'utf8'));
      // External titles and channel names retain the provider's spelling.
      const source =
        name === 'resources.json'
          ? data.map(({ whyWatch }) => whyWatch)
          : name === 'books.json'
            ? Object.values(data).map(({ pageOffsetNote }) => pageOffsetNote)
            : data;
      yield { file, passages: [...strings(source)] };
    } else if (name.endsWith('.mdx')) {
      const prose = (await readFile(file, 'utf8'))
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/u, '')
        .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?/gmu, '')
        .replace(/<[^>]*>/gu, ' ')
        .replace(/\]\([^)]+\)/gu, ']');
      yield { file, passages: [prose] };
    } else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) {
      const code = ts.createSourceFile(
        file,
        await readFile(file, 'utf8'),
        ts.ScriptTarget.ESNext,
        true,
      );
      yield { file, passages: [...codeStrings(code)] };
    }
  }
}
