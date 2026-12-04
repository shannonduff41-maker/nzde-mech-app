import { expect, test } from 'vitest';

import {
  measureTensileTrial,
  simulateTensileTrial,
  tensileMaterials,
} from './tensile-model';

test('the elastic fit meets the three percent requirement for 1000 noisy trials of each material', () => {
  for (const material of tensileMaterials) {
    let worst = 0;
    for (let seed = 0; seed < 1000; seed++) {
      const trial = simulateTensileTrial(material, seed);
      const { modulus, strength, yieldStress, elongation, reduction } =
        measureTensileTrial(trial);
      worst = Math.max(worst, Math.abs(modulus / trial.trueModulus - 1));
      expect(yieldStress).toBeGreaterThan(0);
      expect(strength).toBeGreaterThan(yieldStress);
      expect(elongation).toBeGreaterThan(0);
      expect(reduction).toBeGreaterThan(elongation);
      expect(trial.rows.map(({ extension }) => extension)).toEqual(
        trial.rows.map(({ extension }) => extension).sort((a, b) => a - b),
      );
    }
    expect(worst).toBeLessThanOrEqual(0.03);
  }
});

test('repeatable trials vary with the seed and preserve an observed upper yield or interpolated proof point', () => {
  for (const material of tensileMaterials) {
    const trial = simulateTensileTrial(material, 10);
    expect(trial).toEqual(simulateTensileTrial(material, 10));
    expect(trial.rows).not.toEqual(simulateTensileTrial(material, 11).rows);
    const result = measureTensileTrial(trial);
    const { x, y } = result.yieldPoint;
    if (material === 'steel') {
      expect(y).toBeGreaterThan(result.points[8]?.y ?? Infinity);
      expect(result.points).toContain(result.yieldPoint);
    } else {
      expect(y).toBeCloseTo(
        result.intercept + result.modulus * 1000 * (x - 0.002),
        8,
      );
      expect(result.points).not.toContain(result.yieldPoint);
    }
    expect(result.strength).toBe(
      Math.max(...result.points.map(({ y: stress }) => stress)),
    );
    expect(result.elongation / 100 + 1).toBeCloseTo(
      trial.finalLength / trial.length,
      12,
    );
    expect(
      result.reduction / 100 + trial.finalDiameter ** 2 / trial.diameter ** 2,
    ).toBeCloseTo(1, 12);
  }
});
