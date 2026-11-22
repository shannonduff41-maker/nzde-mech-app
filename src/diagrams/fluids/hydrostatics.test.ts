import { describe, expect, it } from 'vitest';

import {
  barometerHead,
  damPressure,
  manometerLevels,
  tankPressure,
} from './hydrostatics';

describe('hydrostatic figure geometry', () => {
  it('balances pressure at a common datum for positive, negative and equal gas pressures', () => {
    for (const pressure of [2981, -981, 1000]) {
      const { left, right } = manometerLevels({
        pressure,
        reference: 1000,
        density: 1000,
      });
      expect(pressure + 9810 * left).toBeCloseTo(1000 + 9810 * right);
      expect(left + right).toBe(0);
    }
  });

  it('uses vertical head and conserves displaced volume in a two-liquid inclined manometer', () => {
    const { left, right } = manometerLevels({
      pressure: 0,
      reference: 0,
      density: 1000,
      leftLiquid: { density: 800, depth: 0.5 },
      angle: 30,
      areaRatio: 2,
    });
    expect(3924 + 9810 * left).toBeCloseTo(9810 * right);
    expect(2 * left + right / 0.5).toBeCloseTo(0);
  });

  it('uses the pressure difference across a barometer column', () => {
    expect(barometerHead(101300, 13600, 300)).toBeCloseTo(0.75703064, 8);
  });

  it('accumulates pressure at interfaces and computes the force and centre of pressure of a vertical dam', () => {
    expect(
      tankPressure([
        { depth: 0.5, density: 800 },
        { depth: 2, density: 1000 },
      ]),
    ).toEqual([0, 3924, 23544]);
    expect(damPressure(3, 1000)).toEqual({
      base: 29430,
      resultant: 44145,
      height: 1,
    });
  });

  it('rejects physically inconsistent models', () => {
    expect(() =>
      tankPressure([
        { depth: 1, density: 1000 },
        { depth: 1, density: 800 },
      ]),
    ).toThrow(/density/i);
    expect(() =>
      manometerLevels({ pressure: 1, reference: 0, density: 1000, angle: 0 }),
    ).toThrow();
    expect(() => barometerHead(100, 1000, 200)).toThrow();
    expect(() => damPressure(0, 1000)).toThrow();
  });
});
