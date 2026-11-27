import { useDiagram } from '../diagram-context';
import { DrawingStudy } from './drawing-study';
import styles from './sketch-grid.module.css';
import { studyMarkers } from './study-variants';

import type { Point } from '../geometry';
import type { DiagramMode } from '../theme';

type Region = { id: string; label: string };

function Marker({
  point,
  pressed,
  region,
  onToggle,
}: {
  point: Point;
  pressed: boolean;
  region: Region;
  onToggle: () => void;
}) {
  const { map, frame } = useDiagram();
  const { x, y } = map(point);
  return (
    <button
      type="button"
      className={styles.hotspot}
      style={{
        left: `${String((x / frame.width) * 100)}%`,
        top: `${String((y / frame.height) * 100)}%`,
      }}
      aria-label={`${region.id.toUpperCase()}. ${region.label}`}
      aria-pressed={pressed}
      onClick={onToggle}
    >
      {region.id.toUpperCase()}
    </button>
  );
}

/** Position native buttons beside the features in the same viewBox as the figure. */
export function DrawingHotspots({
  mode,
  variant,
  regions,
  selected,
  onSelect,
}: {
  mode: DiagramMode;
  variant: unknown;
  regions: Region[];
  selected: string[];
  onSelect: (ids: string[]) => void;
}) {
  if (variant !== 'line-types' && variant !== 'dimension-errors')
    return <p>The selectable drawing is unavailable.</p>;
  const markers: Record<string, { at: Point }> = studyMarkers[variant];
  return (
    <>
      <p>Select the letter beside each feature that answers the question.</p>
      <DrawingStudy
        mode={mode}
        variant={variant}
        description="Lettered features are available as selectable buttons, with a description at each button."
        overlay={regions.map((region) => {
          const point = markers[region.id]?.at;
          if (!point) return null;
          const pressed = selected.includes(region.id);
          return (
            <Marker
              key={region.id}
              point={point}
              region={region}
              pressed={pressed}
              onToggle={() => {
                onSelect(
                  pressed
                    ? selected.filter((id) => id !== region.id)
                    : [...selected, region.id],
                );
              }}
            />
          );
        })}
      />
    </>
  );
}
