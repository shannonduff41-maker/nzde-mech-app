import { describe, expect, it } from 'vitest';

import { createViewBox, placeLabels } from './geometry';

describe('world to viewBox', () => {
  it('centres the drawing, preserves scale in both axes, and points y up', () => {
    const { map, scale } = createViewBox(
      { x: -2, y: 1, width: 8, height: 2 },
      200,
      100,
      20,
    );
    expect(scale).toBe(20);
    expect(map({ x: -2, y: 1 })).toEqual({ x: 20, y: 70 });
    expect(map({ x: 6, y: 3 })).toEqual({ x: 180, y: 30 });
  });

  it('fits vertical and horizontal extents and centres a point', () => {
    expect(
      createViewBox({ x: 1, y: 1, width: 0, height: 10 }, 120, 80, 20).scale,
    ).toBe(4);
    expect(
      createViewBox({ x: 1, y: 1, width: 10, height: 0 }, 120, 80, 20).scale,
    ).toBe(8);
    expect(
      createViewBox({ x: 1, y: 1, width: 0, height: 0 }, 120, 80, 20).map({
        x: 1,
        y: 1,
      }),
    ).toEqual({ x: 60, y: 40 });
  });
});

describe('greedy label placement', () => {
  const label = { at: { x: 40, y: 50 }, width: 22, height: 16 };
  const frame = { x: 0, y: 0, width: 100, height: 100 };

  it('keeps the first label in place and offsets later labels in input order', () => {
    const placed = placeLabels([label, label, label], frame);
    expect(placed).toEqual([
      { x: 40, y: 50 },
      { x: 40, y: 30 },
      { x: 40, y: 70 },
    ]);
    expect(placeLabels([label, label, label], frame)).toEqual(placed);
  });

  it('clears obstacles and tries alternatives within the frame', () => {
    const edge = { ...label, at: { x: 40, y: 9 } };
    expect(
      placeLabels([edge], frame, [{ x: 28, y: 0, width: 24, height: 18 }]),
    ).toEqual([{ x: 40, y: 49 }]);
  });

  it('clamps out-of-frame labels and retains a position when every candidate is blocked', () => {
    expect(
      placeLabels([{ ...label, at: { x: -20, y: 120 } }], frame, [frame]),
    ).toEqual([{ x: 11, y: 92 }]);
    expect(placeLabels([{ ...label, width: 200, height: 200 }], frame)).toEqual(
      [{ x: 50, y: 50 }],
    );
  });
});
