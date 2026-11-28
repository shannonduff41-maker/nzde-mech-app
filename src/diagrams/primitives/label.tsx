import katex from 'katex';

import { labelSize } from './label-metrics';
import { SvgLabel } from './svg-label';
import { useDiagram } from '../diagram-context';
import styles from '../diagram.module.css';

import type { LabelContent } from './label-metrics';
import type { Point } from '../geometry';

export { labelSize } from './label-metrics';
export type { LabelContent } from './label-metrics';

/** Draw a centred annotation at a viewBox point, using native SVG text for simple labels. */
export function Label({ at, label }: { at: Point; label: LabelContent }) {
  const { theme } = useDiagram();
  const fallback = (
    <SvgLabel
      at={at}
      text={label.text}
      {...(label.italic === undefined ? {} : { italic: label.italic })}
    />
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
