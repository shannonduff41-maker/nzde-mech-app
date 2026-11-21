import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import {
  findNodeAtLocation,
  parseTree,
  printParseErrorCode,
} from 'jsonc-parser';

import type { ParseError } from 'jsonc-parser';
import type { ZodType } from 'zod';

export type Field = readonly (string | number)[];
export type Issue = (
  source: Source,
  field: Field,
  message: string,
  line?: number,
) => void;

export interface Source {
  path: string;
  text: string;
  line: (field: Field) => number;
}

export interface Located<T> {
  source: Source;
  data: T;
}

export function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}

export function readSchema<T>(
  source: Source,
  schema: ZodType<T>,
  input: unknown,
  issue: Issue,
  prefix: Field = [],
): T | undefined {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  for (const problem of result.error.issues) {
    issue(
      source,
      [
        ...prefix,
        ...problem.path.map((part) =>
          typeof part === 'symbol' ? String(part) : part,
        ),
      ],
      problem.message,
    );
  }
  return undefined;
}

export function readJson<T>(
  source: Source,
  schema: ZodType<T>,
  issue: Issue,
): Located<T> | undefined {
  const errors: ParseError[] = [];
  const tree = parseTree(source.text, errors, { disallowComments: true });
  if (!tree || errors.length) {
    for (const error of errors) {
      issue(
        source,
        [],
        `Invalid JSON (${printParseErrorCode(error.error)}).`,
        lineAt(source.text, error.offset),
      );
    }
    return undefined;
  }

  source.line = (field) => {
    for (let length = field.length; length >= 0; length--) {
      const node = findNodeAtLocation(tree, field.slice(0, length));
      if (node) return lineAt(source.text, node.offset);
    }
    return 1;
  };

  function checkKeys(node: NonNullable<typeof tree>, path: Field): void {
    const keys = new Set<string>();
    node.children?.forEach((child, index) => {
      if (node.type === 'array') checkKeys(child, [...path, index]);
      if (node.type !== 'object') return;
      const [key, value] = child.children ?? [];
      if (!key || typeof key.value !== 'string' || !value) return;
      const field = [...path, key.value];
      if (keys.has(key.value)) {
        issue(
          source,
          field,
          `Duplicate JSON key "${key.value}".`,
          lineAt(source.text, key.offset),
        );
      }
      keys.add(key.value);
      checkKeys(value, field);
    });
  }

  checkKeys(tree, []);
  let input: unknown;
  try {
    input = JSON.parse(source.text);
  } catch (error) {
    issue(
      source,
      [],
      `Invalid JSON. ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  }
  const data = readSchema(source, schema, input, issue);
  return data === undefined ? undefined : { source, data };
}

/** Discover and hash content in path order so separate builds produce the same version. */
export async function readSources(root: string, issue: Issue) {
  const sources = new Map<string, Source>();
  async function walk(directory: string): Promise<void> {
    for (const entry of await readdir(resolve(root, directory), {
      withFileTypes: true,
    })) {
      const path = directory ? `${directory}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(path);
      } else if (entry.isSymbolicLink()) {
        issue(
          { path, text: '', line: () => 1 },
          [],
          'Symbolic links are not supported in content.',
        );
      } else if (entry.isFile()) {
        const content = await readFile(resolve(root, path));
        hashEntries.set(path, content);
        sources.set(path, {
          path,
          text: content.toString('utf8'),
          line: () => 1,
        });
      }
    }
  }

  const hashEntries = new Map<string, Buffer>();
  await walk('');
  const hash = createHash('sha256');
  const ordered = [...sources.entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  for (const [path] of ordered) {
    const content = hashEntries.get(path);
    if (content)
      hash.update(JSON.stringify([path, content.length])).update(content);
  }
  return { sources: new Map(ordered), contentVersion: hash.digest('hex') };
}
