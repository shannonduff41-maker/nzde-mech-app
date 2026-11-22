import { useId, useLayoutEffect, useRef, useState } from 'react';

import { DiagramContext } from './diagram-context';
import styles from './diagram.module.css';
import { createViewBox } from './geometry';
import { diagramThemes } from './theme';

import type { Bounds } from './geometry';
import type { DiagramMode } from './theme';
import type { ReactNode } from 'react';

interface DiagramProps {
  title: string;
  description: string;
  world: Bounds;
  width?: number;
  height?: number;
  padding?: number;
  mode?: DiagramMode;
  children: ReactNode;
  overlay?: ReactNode;
}

/** Render an accessible SVG canvas with a shared mapping and readable labels at narrow widths. */
export function Diagram({
  title,
  description,
  world,
  width = 600,
  height = 300,
  padding,
  mode = 'light',
  children,
  overlay,
}: DiagramProps) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [renderedWidth, setRenderedWidth] = useState(width);

  useLayoutEffect(() => {
    const element = svg.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const resize = (inlineSize: number) => {
      // Keep SVG units at least as large as CSS pixels while preserving the aspect ratio.
      if (inlineSize > 0) setRenderedWidth(Math.min(width, inlineSize));
    };
    resize(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) resize(entry.contentRect.width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [width]);

  const theme = diagramThemes[mode];
  const projection = createViewBox(
    world,
    renderedWidth,
    (renderedWidth * height) / width,
    padding,
  );
  const canvas = (
    <svg
      ref={svg}
      className={styles.svg}
      width={width}
      height={height}
      viewBox={projection.viewBox}
      role="img"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      fontFamily={theme.font.family}
      fontSize={theme.font.size}
      color={theme.ink}
      fill={theme.ink}
      strokeLinecap="butt"
      strokeLinejoin="miter"
    >
      <title id={`${id}-title`}>{title}</title>
      <desc id={`${id}-description`}>{description}</desc>
      <rect width="100%" height="100%" fill={theme.paper} />
      <DiagramContext.Provider value={{ ...projection, theme }}>
        {children}
      </DiagramContext.Provider>
    </svg>
  );
  if (!overlay) return canvas;
  return (
    <div className={styles.overlayCanvas}>
      {canvas}
      <DiagramContext.Provider value={{ ...projection, theme }}>
        {overlay}
      </DiagramContext.Provider>
    </div>
  );
}
