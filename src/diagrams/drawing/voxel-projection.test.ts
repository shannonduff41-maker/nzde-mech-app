import { describe, expect, it } from 'vitest';

import { isometricEdges, orthographicEdges } from './voxel-projection';

const cube = { x: 0, y: 0, z: 0 };

describe('voxel projections', () => {
  it('shows exactly four visible sides in each cube view and nine edges in isometric', () => {
    for (const view of ['front', 'top', 'right'] as const) {
      expect(orthographicEdges([cube], view)).toHaveLength(4);
      expect(
        orthographicEdges([cube], view).every(({ hidden }) => !hidden),
      ).toBe(true);
    }
    expect(isometricEdges([cube])).toHaveLength(9);
  });

  it('removes internal seams from a rectangular solid', () => {
    const model = [cube, { x: 1, y: 0, z: 0 }];
    const front = orthographicEdges(model, 'front');
    expect(front).toHaveLength(6);
    expect(front).not.toContainEqual({
      from: { x: 1, y: 0 },
      to: { x: 1, y: 1 },
      hidden: false,
    });
  });

  it('places a front-right tower at the lower right of the top view and left of the right view', () => {
    const model = [
      cube,
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 1, y: 1, z: 0 },
      { x: 1, y: 0, z: 1 },
    ];
    expect(orthographicEdges(model, 'top')).toContainEqual({
      from: { x: 1, y: 0 },
      to: { x: 1, y: 1 },
      hidden: false,
    });
    expect(orthographicEdges(model, 'right')).toContainEqual({
      from: { x: 0, y: 2 },
      to: { x: 1, y: 2 },
      hidden: false,
    });
  });

  it('hides the back step behind the taller front and makes it visible from the right', () => {
    const model = [cube, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }];
    expect(
      orthographicEdges(model, 'front').filter(({ hidden }) => hidden),
    ).toEqual([{ from: { x: 0, y: 1 }, to: { x: 1, y: 1 }, hidden: true }]);
    expect(orthographicEdges(model, 'right')).toContainEqual({
      from: { x: 1, y: 1 },
      to: { x: 2, y: 1 },
      hidden: false,
    });
    expect(orthographicEdges(model, 'top')).toContainEqual({
      from: { x: 0, y: 1 },
      to: { x: 1, y: 1 },
      hidden: false,
    });
  });

  it('projects the four hidden edges around the rear opening of a blind pocket', () => {
    const model = Array.from({ length: 18 }, (_, index) => ({
      x: index % 3,
      y: Math.floor(index / 9),
      z: Math.floor(index / 3) % 3,
    })).filter(({ x, y, z }) => x !== 1 || y !== 1 || z !== 1);
    expect(
      orthographicEdges(model, 'front').filter(({ hidden }) => hidden),
    ).toEqual(
      expect.arrayContaining([
        { from: { x: 1, y: 1 }, to: { x: 2, y: 1 }, hidden: true },
        { from: { x: 1, y: 2 }, to: { x: 2, y: 2 }, hidden: true },
        { from: { x: 1, y: 1 }, to: { x: 1, y: 2 }, hidden: true },
        { from: { x: 2, y: 1 }, to: { x: 2, y: 2 }, hidden: true },
      ]),
    );
    expect(
      orthographicEdges(model, 'front').filter(({ hidden }) => hidden),
    ).toHaveLength(4);
  });

  it('deduplicates repeated cells and rejects fractional lattice coordinates', () => {
    expect(isometricEdges([cube, cube])).toEqual(isometricEdges([cube]));
    expect(() =>
      orthographicEdges([{ x: 0.5, y: 0, z: 0 }], 'front'),
    ).toThrow();
  });
});
