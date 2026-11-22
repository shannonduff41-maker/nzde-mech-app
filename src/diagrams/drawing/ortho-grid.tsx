import { SketchGrid } from './sketch-grid';

import type { SketchGridProps } from './sketch-grid';

/** Draw snapped visible, hidden and centre lines on orthographic graph paper. */
export function OrthoGrid(props: SketchGridProps) {
  return (
    <SketchGrid title="Orthographic sketch grid" {...props} isometric={false} />
  );
}
