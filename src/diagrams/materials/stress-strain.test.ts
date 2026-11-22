import { describe, expect, it } from 'vitest';

import { materialCurves } from './stress-strain';

describe('illustrative engineering stress–strain data', () => {
  it('has a 200 GPa elastic slope, upper and lower yield, a plateau, hardening and necking', () => {
    const steel = materialCurves['mild-steel'];
    const [, upper, lower, plateau] = steel.points;
    expect(upper.y / upper.x).toBeCloseTo(200_000);
    expect(upper.y).toBeGreaterThan(lower?.y ?? Infinity);
    expect(plateau?.y).toBe(lower?.y);
    expect(plateau?.x).toBeGreaterThan(lower?.x ?? Infinity);
    expect(steel.ultimate.y).toBe(Math.max(...steel.points.map(({ y }) => y)));
    expect(steel.fracture.x).toBeGreaterThan(steel.ultimate.x);
    expect(steel.fracture.y).toBeLessThan(steel.ultimate.y);
  });

  it('puts the aluminium proof point on the curve and on a line parallel to the 70 GPa elastic slope', () => {
    const aluminium = materialCurves.aluminium;
    const [, elastic] = aluminium.points;
    const line = aluminium.detail?.offset;
    expect(elastic.y / elastic.x).toBe(70_000);
    expect(line?.intercept).toBe(0.002);
    expect(line?.modulus).toBe(70_000);
    expect(line?.proof.y).toBeCloseTo(245);
    expect(aluminium.points).toContain(line?.proof);
    const difference = (x: number, y: number) => y - 70_000 * (x - 0.002);
    expect(
      aluminium.points
        .filter(({ x }) => x < 0.0055)
        .every(({ x, y }) => difference(x, y) > 0),
    ).toBe(true);
    expect(
      aluminium.points
        .filter(({ x }) => x > 0.0055)
        .every(({ x, y }) => difference(x, y) < 0),
    ).toBe(true);
  });

  it('ends the brittle curve at its peak at low strain', () => {
    const iron = materialCurves.brittle;
    expect(iron.points.at(-1)).toBe(iron.ultimate);
    expect(iron.fracture).toBe(iron.ultimate);
    expect(iron.fracture.x).toBeLessThan(0.005);
  });
});
