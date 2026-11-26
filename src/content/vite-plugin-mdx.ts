import { fileURLToPath } from 'node:url';

import mdx from '@mdx-js/rollup';
import GithubSlugger from 'github-slugger';
import rehypeKatex from 'rehype-katex';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMath from 'remark-math';
import { visit } from 'unist-util-visit';

import { headingText, literalAttribute } from './pipeline/lesson.ts';

import type { Element, Root } from 'hast';
import type { Root as Markdown } from 'mdast';
import type { Plugin } from 'vite';

/** Compile checked lesson MDX to React and keep validator and renderer anchors identical. */
export function lessonMdx(): Plugin {
  return mdx({
    include: /\.mdx$/u,
    remarkPlugins: [remarkFrontmatter, remarkMath, lessonMarkup],
    rehypePlugins: [
      [rehypeKatex, { output: 'mathml', trust: false }],
      mathRoles,
    ],
  });
}

export const lessonComponents = fileURLToPath(
  new URL('../ui/lesson/index.ts', import.meta.url),
);

function lessonMarkup() {
  return (tree: Markdown) => {
    const slugs = new GithubSlugger();
    visit(tree, 'heading', (node) => {
      node.data = {
        ...node.data,
        hProperties: {
          id: slugs.slug(node.children.map(headingText).join('')),
        },
      };
    });
    visit(tree, 'mdxJsxFlowElement', (node) => {
      if (node.name !== 'Formula') return;
      const tex = literalAttribute(node, 'tex');
      if (tex)
        node.children.unshift({
          type: 'math',
          value: tex,
          data: {
            hName: 'pre',
            hChildren: [
              {
                type: 'element',
                tagName: 'code',
                properties: { className: ['language-math'] },
                children: [{ type: 'text', value: tex }],
              },
            ],
          },
        });
    });
  };
}

function mathRoles() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'math') node.properties.role = 'math';
    });
  };
}
