import { useId } from 'react';

import { IsoView } from './iso-view';
import styles from './sketch-grid.module.css';
import { isometricEdges } from './voxel-projection';

import type { Voxel } from './voxel-projection';
import type { DiagramMode } from '../theme';

export function IsoAnswerOptions({
  options,
  selected,
  onSelect,
  mode,
}: {
  options: { id: string; voxels: Voxel[]; extraDash: boolean }[];
  selected: string | undefined;
  onSelect: (id: string) => void;
  mode: DiagramMode;
}) {
  const name = useId();
  const points = options.flatMap(({ voxels }) =>
    isometricEdges(voxels).flatMap(({ from, to }) => [from, to]),
  );
  const horizontal = points.map(({ x }) => x);
  const vertical = points.map(({ y }) => y);
  const x = Math.min(...horizontal);
  const y = Math.min(...vertical);
  const world = {
    x,
    y,
    width: Math.max(...horizontal) - x,
    height: Math.max(...vertical) - y,
  };

  return (
    <div className={styles.isoChoices}>
      {options.map(({ id, voxels, extraDash }) => (
        <label key={id} className={styles.isoChoice}>
          <span>
            <input
              type="radio"
              name={name}
              value={id}
              checked={id === selected}
              onChange={() => {
                onSelect(id);
              }}
            />
            Option {id.toUpperCase()}
          </span>
          <IsoView
            voxels={voxels}
            extraDash={extraDash}
            mode={mode}
            compact
            world={world}
          />
        </label>
      ))}
    </div>
  );
}
