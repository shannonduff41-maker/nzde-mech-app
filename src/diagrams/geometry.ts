export interface Point {
  x: number;
  y: number;
}

export interface Bounds extends Point {
  width: number;
  height: number;
}

/** Fit Cartesian world bounds into an SVG viewport with a uniform scale and y pointing up. */
export function createViewBox(
  world: Bounds,
  width: number,
  height: number,
  padding = 24,
) {
  const inset = Math.min(padding, width / 4, height / 4);
  const scale = Math.min(
    world.width > 0 ? (width - 2 * inset) / world.width : Infinity,
    world.height > 0 ? (height - 2 * inset) / world.height : Infinity,
  );
  const units = Number.isFinite(scale) ? scale : 1;
  const map = ({ x, y }: Point): Point => ({
    x: width / 2 + (x - world.x - world.width / 2) * units,
    y: height / 2 - (y - world.y - world.height / 2) * units,
  });

  return {
    map,
    scale: units,
    frame: { x: 0, y: 0, width, height },
    viewBox: `0 0 ${String(width)} ${String(height)}`,
  };
}

/** Return the unit direction from start to end, or null for coincident points. */
export function direction(start: Point, end: Point) {
  const x = end.x - start.x;
  const y = end.y - start.y;
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length, length } : null;
}

/** Offset an SVG point by a signed distance along a unit vector. */
export function advance(point: Point, vector: Point, distance: number): Point {
  return { x: point.x + vector.x * distance, y: point.y + vector.y * distance };
}

/** Return an SVG point on a circle from a Cartesian angle in degrees. */
export function onCircle(
  centre: Point,
  radius: number,
  degrees: number,
): Point {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: centre.x + radius * Math.cos(radians),
    y: centre.y - radius * Math.sin(radians),
  };
}

/** Format a point for use in SVG path and polygon attributes. */
export function coordinates(point: Point) {
  return `${String(point.x)},${String(point.y)}`;
}

/** Describe a circular SVG arc with a signed Cartesian sweep of at most one turn. */
export function arcPath(
  centre: Point,
  radius: number,
  start: number,
  sweep: number,
) {
  const from = onCircle(centre, radius, start);
  const to = onCircle(centre, radius, start + sweep);
  const r = String(radius);
  const arc = (angle: number, end: Point) =>
    `A ${r} ${r} 0 ${Math.abs(angle) > 180 ? '1' : '0'} ${angle < 0 ? '1' : '0'} ${coordinates(end)}`;
  const segments =
    Math.abs(sweep) >= 360
      ? `${arc(sweep / 2, onCircle(centre, radius, start + sweep / 2))} ${arc(sweep / 2, from)}`
      : arc(sweep, to);
  return `M ${coordinates(from)} ${segments}`;
}

interface LabelBox {
  at: Point;
  width: number;
  height: number;
}

/** Turn a centred label into a viewBox obstacle. */
export function labelBounds({ at, width, height }: LabelBox): Bounds {
  return { x: at.x - width / 2, y: at.y - height / 2, width, height };
}

/** Place labels in priority order, trying nearby offsets before keeping their clamped anchors. */
export function placeLabels(
  labels: readonly LabelBox[],
  frame: Bounds,
  obstacles: readonly Bounds[] = [],
) {
  const occupied = [...obstacles];
  const offsets = [
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 1, y: -1 },
    { x: -1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
  ];
  const gap = 4;
  return labels.map((label) => {
    const { width, height } = label;
    const halfWidth = Math.min(width, frame.width) / 2;
    const halfHeight = Math.min(height, frame.height) / 2;
    const anchor = {
      x: Math.max(
        frame.x + halfWidth,
        Math.min(label.at.x, frame.x + frame.width - halfWidth),
      ),
      y: Math.max(
        frame.y + halfHeight,
        Math.min(label.at.y, frame.y + frame.height - halfHeight),
      ),
    };
    const candidates = [anchor];
    for (const step of [1, 2]) {
      for (const offset of offsets) {
        candidates.push({
          x: anchor.x + offset.x * (width + gap) * step,
          y: anchor.y + offset.y * (height + gap) * step,
        });
      }
    }
    const at =
      candidates.find((candidate) => {
        const box = labelBounds({ ...label, at: candidate });
        return (
          box.x >= frame.x &&
          box.y >= frame.y &&
          box.x + width <= frame.x + frame.width &&
          box.y + height <= frame.y + frame.height &&
          occupied.every(
            (other) =>
              box.x >= other.x + other.width + gap ||
              other.x >= box.x + width + gap ||
              box.y >= other.y + other.height + gap ||
              other.y >= box.y + height + gap,
          )
        );
      }) ?? anchor;
    occupied.push(labelBounds({ ...label, at }));
    return at;
  });
}
