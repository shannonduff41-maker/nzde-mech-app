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
