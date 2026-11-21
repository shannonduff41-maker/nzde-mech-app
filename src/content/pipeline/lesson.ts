import GithubSlugger from 'github-slugger';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMath from 'remark-math';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { isNode, LineCounter, parseDocument } from 'yaml';

import { readSchema } from './source.ts';
import { Cite, LessonFrontmatter } from '../schema/index.ts';

import type { Issue, Source } from './source.ts';
import type { Heading, Parent } from 'mdast';

const parser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkMath)
  .use(remarkMdx);

type LessonReference = {
  kind: 'template' | 'misconception' | 'link' | 'prose';
  value: string;
  line: number;
  seed?: number;
};

function headingText(node: Heading['children'][number]): string {
  if ('value' in node) return node.value;
  if ('alt' in node) return node.alt ?? '';
  return 'children' in node ? node.children.map(headingText).join('') : '';
}

export function readMdx(source: Source, issue: Issue, isLesson: boolean) {
  let tree;
  try {
    tree = parser.parse(source.text);
  } catch (error) {
    const line =
      error instanceof Error &&
      'line' in error &&
      typeof error.line === 'number'
        ? error.line
        : 1;
    issue(
      source,
      [],
      `Invalid MDX. ${error instanceof Error ? error.message : String(error)}`,
      line,
    );
    return undefined;
  }

  const frontmatter = tree.children[0];
  let data: LessonFrontmatter | undefined;
  if (isLesson) {
    if (frontmatter?.type !== 'yaml') {
      issue(source, [], 'Lesson requires YAML frontmatter.');
      return undefined;
    }
    const start = frontmatter.position?.start.line ?? 1;
    const lines = new LineCounter();
    const yaml = parseDocument(frontmatter.value, { lineCounter: lines });
    source.line = (field) => {
      const yamlPath = field.slice(1);
      for (let length = yamlPath.length; length >= 0; length--) {
        const node: unknown = yaml.getIn(yamlPath.slice(0, length), true);
        if (isNode(node) && node.range)
          return start + lines.linePos(node.range[0]).line;
      }
      return start;
    };
    if (yaml.errors.length) {
      for (const error of yaml.errors) {
        issue(
          source,
          ['frontmatter'],
          error.message,
          start + lines.linePos(error.pos[0]).line,
        );
      }
      return undefined;
    }
    try {
      data = readSchema(
        source,
        LessonFrontmatter,
        yaml.toJS({ maxAliasCount: 0 }),
        issue,
        ['frontmatter'],
      );
    } catch (error) {
      issue(
        source,
        ['frontmatter'],
        error instanceof Error ? error.message : String(error),
        start,
      );
    }
  }

  const headings = new Set<string>();
  const slugger = new GithubSlugger();
  const references: LessonReference[] = [];
  const citations: { book: string; line: number }[] = [];
  const furtherReading = tree.children.at(-1);
  let furtherReadingCitations = 0;
  const ancestry = new WeakMap<object, Parent>();
  visit(tree, (node, _index, parent) => {
    if (parent) ancestry.set(node, parent);
    const line = node.position?.start.line ?? 1;
    if (node.type === 'heading')
      headings.add(slugger.slug(node.children.map(headingText).join('')));
    if (
      node.type === 'link' ||
      node.type === 'definition' ||
      node.type === 'image'
    ) {
      references.push({ kind: 'link', value: node.url, line });
    }
    if (node.type === 'text') {
      if (isLesson) references.push({ kind: 'prose', value: node.value, line });
    }
    if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement')
      return;

    const component = node.name;
    const attribute = (name: string) =>
      node.attributes.find(
        (attr) => attr.type === 'mdxJsxAttribute' && attr.name === name,
      );
    function literal(name: string): string | undefined {
      const attr = attribute(name);
      if (
        attr?.type === 'mdxJsxAttribute' &&
        typeof attr.value === 'string' &&
        attr.value.trim()
      )
        return attr.value;
      issue(
        source,
        [component ?? 'JSX', name],
        'Expected a non-empty literal attribute.',
        line,
      );
      return undefined;
    }

    if (node.name === 'WorkedExample' || node.name === 'Check') {
      const template = literal('template');
      if (template && node.name === 'Check')
        references.push({ kind: 'template', value: template, line });
      if (node.name === 'WorkedExample') {
        const seed = attribute('seed');
        const value =
          seed?.type === 'mdxJsxAttribute' && typeof seed.value === 'object'
            ? seed.value?.value
            : undefined;
        const validSeed =
          !!value &&
          /^\d+$/u.test(value.trim()) &&
          Number(value) <= 0xffff_ffff;
        if (!validSeed) {
          issue(
            source,
            [node.name, 'seed'],
            'Expected an unsigned 32-bit integer seed.',
            line,
          );
        }
        if (template)
          references.push({
            kind: 'template',
            value: template,
            line,
            ...(validSeed ? { seed: Number(value) } : {}),
          });
      }
    } else if (node.name === 'Cite') {
      const attributes: Record<string, string> = {};
      for (const attr of node.attributes) {
        if (attr.type !== 'mdxJsxAttribute' || typeof attr.value !== 'string') {
          issue(
            source,
            ['Cite'],
            'Cite attributes must be literal strings.',
            line,
          );
          continue;
        }
        attributes[attr.name] = attr.value;
      }
      const here: Issue = (file, field, message) => {
        issue(file, field, message, line);
      };
      const cite = readSchema(source, Cite, attributes, here, ['Cite']);
      if (cite) {
        if (!cite.chapter && !cite.section)
          issue(
            source,
            ['Cite'],
            'Give a chapter or section for further reading.',
            line,
          );
        citations.push({ book: cite.book, line });
        let container: Parent | undefined = parent;
        while (container) {
          if (
            container === furtherReading &&
            'name' in container &&
            container.name === 'FurtherReading'
          ) {
            furtherReadingCitations++;
            break;
          }
          container = ancestry.get(container);
        }
      }
    } else if (node.name === 'Mistake') {
      const value = literal('id');
      if (value) references.push({ kind: 'misconception', value, line });
    } else if (node.name === 'Figure') {
      literal('component');
      literal('alt');
    } else if (node.name === 'a' || node.name === 'img') {
      const value = literal(node.name === 'a' ? 'href' : 'src');
      if (value) references.push({ kind: 'link', value, line });
    }
  });

  if (isLesson && !furtherReadingCitations) {
    issue(
      source,
      ['FurtherReading'],
      'End the lesson with a FurtherReading block containing at least one Cite.',
    );
  }
  return { source, data, headings, references, citations };
}

export type Mdx = NonNullable<ReturnType<typeof readMdx>>;
