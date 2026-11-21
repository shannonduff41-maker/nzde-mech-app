import katex from 'katex';

import { useDiagram } from '../diagram-context';
import styles from '../diagram.module.css';

import type { Point } from '../geometry';

/** Give complex TeX labels an equivalent plain-text fallback. */
export interface LabelContent {
  text: string;
  italic?: boolean;
  tex?: string;
}

/** Estimate centred label bounds in viewBox units without relying on browser font metrics. */
export function labelSize(label: LabelContent, size: number) {
  return {
    width: Math.max(size, label.text.length * size * 0.65),
    height: size * (label.tex ? 2.2 : 1.15),
  };
}

/** Draw a centred annotation at a viewBox point, using native SVG text for simple labels. */
export function Label({ at, label }: { at: Point; label: LabelContent }) {
  const { theme } = useDiagram();
  const italic =
    label.italic ??
    (/^\p{L}$/u.test(label.text) ? theme.font.italicVariables : false);
  const fallback = (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="central"
      fontStyle={italic ? 'italic' : 'normal'}
    >
      {label.text}
    </text>
  );
  if (!label.tex) return fallback;

  let markup: string;
  try {
    markup = katex.renderToString(label.tex, {
      output: 'mathml',
      trust: false,
      strict: 'error',
      maxExpand: 200,
      maxSize: 4,
    });
  } catch (error) {
    if (error instanceof katex.ParseError) return fallback;
    throw error;
  }

  const { width, height } = labelSize(label, theme.font.size);
  return (
    <switch>
      <foreignObject
        x={at.x - width / 2}
        y={at.y - height / 2}
        width={width}
        height={height}
        requiredExtensions="http://www.w3.org/1999/xhtml"
      >
        {/* KaTeX escapes input and trust is disabled. MathML uses the browser's layout without inline CSS. */}
        <div
          className={styles.formula}
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      </foreignObject>
      {fallback}
    </switch>
  );
}
