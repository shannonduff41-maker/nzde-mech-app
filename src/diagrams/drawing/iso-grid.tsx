import { SketchGrid } from './sketch-grid';

import type { SketchGridProps } from './sketch-grid';

/** Draw snapped segments on isometric paper. */
export function IsoGrid(props: SketchGridProps) {
  return <SketchGrid title="Isometric sketch grid" {...props} isometric />;
}
