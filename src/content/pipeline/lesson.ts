import GithubSlugger from 'github-slugger';
import { renderToString } from 'katex';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMath from 'remark-math';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { isNode, LineCounter, parseDocument } from 'yaml';
import { z } from 'zod';

import { checkFormulaDimensions } from './formula-dimensions.ts';
import { mdxLiteral } from './mdx-literal.ts';
import { readSchema } from './source.ts';
import { getDiagramSchema } from '../../diagrams/diagram-props.ts';
import { parseUnit } from '../../engine/templates/instantiate.ts';
import { Cite, LessonFrontmatter } from '../schema/index.ts';

import type { Issue, Source } from './source.ts';
import type { Heading, Parent } from 'mdast';

const parser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkMath)
  .use(remarkMdx);

export function literalAttribute(node: MdxElement, name: string) {
  const value = node.attributes.find(
    (attr) => attr.type === 'mdxJsxAttribute' && attr.name === name,
  );
  return value?.type === 'mdxJsxAttribute' && typeof value.value === 'string'
    ? value.value
    : undefined;
}

type MdxElement = Extract<
  import('mdast').RootContent,
  { type: 'mdxJsxFlowElement' | 'mdxJsxTextElement' }
>;

const lessonProps = new Map<string, readonly string[]>([
  ['Why', []],
  ['Formula', ['id', 'tex', 'symbols']],
  ['Figure', ['component', 'props', 'caption', 'alt', 'openLabel']],
  ['WorkedExample', ['template', 'seed']],
  ['Check', ['title', 'template', 'seed', 'count']],
  ['Mistake', ['id']],
  ['KeyPoint', []],
  ['FurtherReading', []],
  ['Video', ['id']],
  ['Cite', ['book', 'chapter', 'section', 'pages', 'note']],
  ['Glossary', ['term']],
  ['PropertyTable', ['name', 'caption', 'label', 'props']],
]);
const htmlProps = new Map<string, readonly string[]>([
  ['details', []],
  ['summary', []],
  ['kbd', []],
  ['sub', []],
  ['sup', []],
  ['table', []],
  ['caption', []],
  ['thead', []],
  ['tbody', []],
  ['tr', []],
  ['th', ['scope']],
  ['td', []],
  ['br', []],
]);

const formulaSymbols = z
  .record(
    z.string().min(1),
    z.union([
      z.string().min(1),
      z.strictObject({
        unit: z.string().min(1),
        meaning: z.string().min(1),
        label: z.string().min(1).optional(),
      }),
    ]),
  )
  .refine(
    (symbols) => Object.keys(symbols).length > 0,
    'List the formula symbols and their units.',
  );

type LessonReference = {
  kind:
    | 'template'
    | 'misconception'
    | 'glossary'
    | 'video'
    | 'link'
    | 'prose'
    | 'property-table';
  value: string;
  line: number;
  seed?: number;
  count?: number;
  columns?: string[];
};

export function headingText(node: Heading['children'][number]): string {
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
  const imports = new Set<string>();
  const used = new Map<string, number>();
  const furtherReading = tree.children.at(-1);
  let furtherReadingCitations = 0;
  const ancestry = new WeakMap<object, Parent>();
  visit(tree, (node, _index, parent) => {
    if (parent) ancestry.set(node, parent);
    const line = node.position?.start.line ?? 1;
    function checkTex(tex: string) {
      try {
        renderToString(tex, {
          trust: false,
          throwOnError: true,
          output: 'mathml',
        });
      } catch (error) {
        issue(
          source,
          ['math'],
          error instanceof Error ? error.message : String(error),
          line,
        );
      }
    }
    if (node.type === 'math' || node.type === 'inlineMath') {
      checkTex(node.value);
      if (node.value.includes('='))
        issue(
          source,
          ['math'],
          'Put equations in a Formula with a symbols table to check their dimensions.',
          line,
        );
    }
    if (node.type === 'heading')
      headings.add(slugger.slug(node.children.map(headingText).join('')));
    if (node.type === 'image' || node.type === 'imageReference') {
      issue(source, ['MDX'], 'Use a Figure for lesson imagery.', line);
    }
    if (node.type === 'link' || node.type === 'definition') {
      references.push({ kind: 'link', value: node.url, line });
    }
    if (node.type === 'text') {
      if (isLesson) references.push({ kind: 'prose', value: node.value, line });
    }
    if (node.type === 'mdxjsEsm') {
      const statements = node.data?.estree?.body ?? [];
      if (
        !statements.length ||
        !statements.every(
          (statement) =>
            statement.type === 'ImportDeclaration' &&
            statement.source.value === '@lesson' &&
            statement.specifiers.length > 0 &&
            statement.specifiers.every(
              (specifier) =>
                specifier.type === 'ImportSpecifier' &&
                specifier.imported.type === 'Identifier' &&
                specifier.imported.name === specifier.local.name &&
                lessonProps.has(specifier.local.name),
            ),
        )
      )
        issue(
          source,
          ['MDX'],
          'Only named lesson component imports from "@lesson" are supported.',
          line,
        );
      for (const statement of statements) {
        if (
          statement.type === 'ImportDeclaration' &&
          statement.source.value === '@lesson'
        )
          for (const specifier of statement.specifiers)
            imports.add(specifier.local.name);
      }
      return;
    }
    if (
      node.type === 'mdxFlowExpression' ||
      node.type === 'mdxTextExpression'
    ) {
      if (
        node.data?.estree?.body.length !== 0 ||
        !node.value.trimStart().startsWith('/*')
      )
        issue(
          source,
          ['MDX'],
          'Use Markdown or a lesson component in place of a JavaScript expression.',
          line,
        );
      return;
    }
    if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement')
      return;

    const component = node.name;
    const fields = component
      ? (lessonProps.get(component) ?? htmlProps.get(component))
      : undefined;
    if (!fields) {
      issue(
        source,
        ['MDX'],
        `Unknown lesson element "${component ?? 'fragment'}".`,
        line,
      );
      return;
    }
    if (component && lessonProps.has(component)) {
      if (
        node.type === 'mdxJsxTextElement' &&
        component !== 'Glossary' &&
        component !== 'Cite'
      )
        issue(
          source,
          [component],
          'Put this lesson component on its own line.',
          line,
        );
      if (!isLesson && component !== 'Formula')
        issue(
          source,
          [component],
          'Use Markdown or Formula in a formula sheet.',
          line,
        );
      used.set(component, line);
    }
    const seen = new Set<string>();
    for (const attr of node.attributes) {
      if (attr.type === 'mdxJsxAttribute') {
        if (seen.has(attr.name))
          issue(
            source,
            [component ?? 'MDX', attr.name],
            'Duplicate attribute.',
            line,
          );
        seen.add(attr.name);
      }
      if (attr.type !== 'mdxJsxAttribute' || !fields.includes(attr.name)) {
        issue(
          source,
          [component ?? 'MDX'],
          'Use the documented literal attributes for this element.',
          line,
        );
      } else if (
        attr.name !== 'seed' &&
        attr.name !== 'count' &&
        attr.name !== 'symbols' &&
        attr.name !== 'props' &&
        typeof attr.value !== 'string'
      ) {
        issue(
          source,
          [component ?? 'MDX', attr.name],
          'Expected a literal string.',
          line,
        );
      }
    }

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

    function expression(name: string, fallback?: unknown): unknown {
      const attr = attribute(name);
      if (!attr) return fallback;
      if (
        attr.type !== 'mdxJsxAttribute' ||
        !attr.value ||
        typeof attr.value === 'string' ||
        !attr.value.data?.estree
      ) {
        issue(
          source,
          [component ?? 'JSX', name],
          'Expected a literal JSX expression.',
          line,
        );
        return undefined;
      }
      try {
        return mdxLiteral(attr.value.data.estree);
      } catch (error) {
        issue(
          source,
          [component ?? 'JSX', name],
          error instanceof Error ? error.message : String(error),
          line,
        );
      }
    }

    function integer(
      name: string,
      min: number,
      max: number,
      fallback?: number,
    ) {
      const result = z
        .int()
        .min(min)
        .max(max)
        .safeParse(expression(name, fallback));
      if (!result.success) {
        issue(
          source,
          [component ?? 'JSX', name],
          name === 'seed'
            ? 'Expected an unsigned 32-bit integer seed.'
            : `Expected an integer from ${String(min)} to ${String(max)}.`,
          line,
        );
      }
      return result.data;
    }

    if (node.name === 'PropertyTable') {
      const name = literal('name');
      literal('caption');
      literal('label');
      const columns = z
        .record(z.string().min(1), z.string().min(1))
        .safeParse(expression('props'));
      if (!columns.success || Object.keys(columns.data).length < 2) {
        issue(
          source,
          ['PropertyTable', 'props'],
          'Name at least two table columns and their headings.',
          line,
        );
      } else if (name) {
        references.push({
          kind: 'property-table',
          value: name,
          line,
          columns: Object.keys(columns.data),
        });
      }
    } else if (node.name === 'WorkedExample' || node.name === 'Check') {
      const template = literal('template');
      const seed = integer(
        'seed',
        0,
        0xffff_ffff,
        node.name === 'Check' ? 1 : undefined,
      );
      const count =
        node.name === 'Check' ? integer('count', 1, 4, 1) : undefined;
      if (template)
        references.push({
          kind: 'template',
          value: template,
          line,
          ...(seed === undefined ? {} : { seed }),
          ...(count === undefined ? {} : { count }),
        });
    } else if (node.name === 'Video') {
      const value = literal('id');
      if (value) references.push({ kind: 'video', value, line });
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
    } else if (node.name === 'Glossary') {
      const value = literal('term');
      if (value) references.push({ kind: 'glossary', value, line });
    } else if (node.name === 'Formula') {
      literal('id');
      const tex = literal('tex');
      if (tex) checkTex(tex);
      const symbols = formulaSymbols.safeParse(expression('symbols'));
      if (!symbols.success)
        issue(
          source,
          ['Formula', 'symbols'],
          symbols.error.issues[0]?.message ?? 'Invalid symbols table.',
          line,
        );
      else {
        const units = Object.fromEntries(
          Object.entries(symbols.data).map(([symbol, value]) => [
            symbol,
            typeof value === 'string' ? value : value.unit,
          ]),
        );
        let valid = true;
        for (const [symbol, unit] of Object.entries(units)) {
          try {
            parseUnit(unit);
          } catch {
            valid = false;
            issue(
              source,
              ['Formula', 'symbols', symbol],
              `Unknown unit "${unit}".`,
              line,
            );
          }
        }
        if (tex && valid) {
          try {
            checkFormulaDimensions(tex, units);
          } catch (error) {
            issue(
              source,
              ['Formula', 'tex'],
              error instanceof Error ? error.message : String(error),
              line,
            );
          }
        }
      }
    } else if (node.name === 'Figure') {
      const id = literal('component');
      literal('alt');
      literal('caption');
      if (attribute('openLabel')) literal('openLabel');
      const definition = id && getDiagramSchema(id);
      if (id && !definition)
        issue(
          source,
          ['Figure', 'component'],
          `Unknown diagram "${id}".`,
          line,
        );
      if (definition) {
        const props = definition.safeParse(expression('props', {}));
        if (!props.success)
          for (const { path, message } of props.error.issues)
            issue(
              source,
              ['Figure', 'props', ...path.map(String)],
              message,
              line,
            );
      }
    }
  });

  for (const [name, line] of used)
    if (!imports.has(name))
      issue(source, [name], `Import "${name}" from "@lesson".`, line);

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
