import { useId, useState } from 'react';

import { OrthoGrid } from './ortho-grid';
import styles from './sketch-grid.module.css';

import type { SketchSegment } from './sketch-model';
import type { OrthographicView } from './voxel-projection';
import type { DiagramMode } from '../theme';

export function OrthoSketchAnswer({
  response,
  onEdit,
  width,
  depth,
  height,
  showHidden,
  mode,
}: {
  response: Partial<Record<OrthographicView, SketchSegment[]>>;
  onEdit: (view: OrthographicView, segments: readonly SketchSegment[]) => void;
  width: number;
  depth: number;
  height: number;
  showHidden: boolean;
  mode: DiagramMode;
}) {
  const [view, setView] = useState<OrthographicView>('front');
  const id = useId();
  const views = { top: 'Top', front: 'Front', right: 'Right' };
  return (
    <div className={styles.editor}>
      <p>
        Third angle places Top above Front and Right to the right of Front.
        Select a view to edit it.
      </p>
      <p>
        {showHidden
          ? 'Draw continuous visible edges and dashed hidden edges.'
          : 'Draw the visible edges.'}{' '}
        Each grid interval is one cube edge.
      </p>
      <fieldset className={styles.viewSelector}>
        <legend>View to draw</legend>
        <div className={styles.viewLayout}>
          {(['top', 'front', 'right'] as const).map((side) => (
            <label key={side} data-view={side}>
              <input
                type="radio"
                name={id}
                checked={view === side}
                onChange={() => {
                  setView(side);
                }}
              />
              {views[side]}
              {response[side]?.length ? (
                <span className={styles.srOnly}>, started</span>
              ) : null}
            </label>
          ))}
        </div>
      </fieldset>
      <OrthoGrid
        key={view}
        columns={view === 'right' ? depth : width}
        rows={view === 'top' ? depth : height}
        title={`${views[view]} view grid`}
        removeSegments
        lineTypes={showHidden ? ['visible', 'hidden'] : ['visible']}
        mode={mode}
        segments={response[view] ?? []}
        onChange={(segments) => {
          onEdit(view, segments);
        }}
      />
    </div>
  );
}
