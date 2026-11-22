import { describe, expect, it } from 'vitest';

import { latticePoint, sketchKey, snapToGrid } from './sketch-model';

describe('sketch snapping', () => {
  it('finds the closest staggered intersection even across a column boundary', () => {
    expect(snapToGrid({ x: 0.49, y: 0.51 }, 6, 5, true)).toEqual({
      column: 1,
      row: 0,
    });
    expect(snapToGrid({ x: 0.49, y: 0.51 }, 6, 5, false)).toEqual({
      column: 0,
      row: 1,
    });
    const at = { column: 5, row: 2 };
    expect(snapToGrid(latticePoint(at, true), 6, 5, true)).toEqual(at);
  });

  it('clamps an off-grid position and ignores endpoint order when editing', () => {
    expect(snapToGrid({ x: 100, y: -20 }, 6, 5, false)).toEqual({
      column: 6,
      row: 0,
    });
    const a = { column: 0, row: 0 };
    const b = { column: 1, row: 3 };
    expect(sketchKey({ from: a, to: b })).toBe(sketchKey({ from: b, to: a }));
  });
});
