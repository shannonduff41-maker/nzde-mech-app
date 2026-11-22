import { useDiagram } from '../diagram-context';
import styles from './mechanics.module.css';

import type { Point } from '../geometry';
import type { CSSProperties } from 'react';

interface HandleProps {
  name: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  from: Point;
  to: Point;
  axis: 'x' | 'y';
  onChange: (value: number) => void;
}

/** Place a native slider over the plotted interval so the visible thumb is also the drag target. */
export function RangeHandle({
  name,
  unit,
  value,
  min,
  max,
  step,
  from,
  to,
  axis,
  onChange,
}: HandleProps) {
  const { map, frame, theme } = useDiagram();
  const a = map(from);
  const b = map(to);
  const vertical = axis === 'y';
  const customStyle: CSSProperties & {
    '--handle-ink': string;
    '--handle-paper': string;
  } = {
    '--handle-ink': theme.ink,
    '--handle-paper': theme.paper,
    left: `calc(${String((100 * a.x) / frame.width)}% - 22px)`,
    top: `calc(${String((100 * Math.min(a.y, b.y)) / frame.height)}% - 22px)`,
    width: vertical
      ? 44
      : `calc(${String((100 * Math.abs(b.x - a.x)) / frame.width)}% + 44px)`,
    height: vertical
      ? `calc(${String((100 * Math.abs(b.y - a.y)) / frame.height)}% + 44px)`
      : 44,
  };
  return (
    <input
      type="range"
      aria-label={name}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuetext={`${new Intl.NumberFormat('en-NZ', { maximumFractionDigits: 6 }).format(value)} ${unit}`}
      className={vertical ? styles.verticalHandle : styles.handle}
      style={customStyle}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => {
        onChange(event.currentTarget.valueAsNumber);
      }}
    />
  );
}
