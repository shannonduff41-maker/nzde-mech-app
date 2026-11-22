import { describe, expect, it } from 'vitest';

import { heatingStages, wallProfile } from './thermal-model';

describe('thermal profiles', () => {
  it('holds melting and boiling temperatures constant through their enthalpy increments', () => {
    const stages = heatingStages(2, -10, 120, {
      solidCapacity: 2110,
      liquidCapacity: 4181,
      vapourCapacity: 2010,
      fusion: 334000,
      vaporisation: 2257000,
    });
    expect(stages.map(({ x, y }) => [x, y])).toEqual([
      [0, -10],
      [42.2, 0],
      [710.2, 0],
      [1546.4, 100],
      [6060.4, 100],
      [6140.8, 120],
    ]);
  });

  it('conserves heat flux and gives each material a slope inversely proportional to conductivity', () => {
    const layers = [
      { name: 'One', thickness: 0.1, conductivity: 0.2 },
      { name: 'Two', thickness: 0.2, conductivity: 0.8 },
    ];
    const result = wallProfile(layers, 30, 0);
    expect(result.heatFlux).toBe(40);
    expect(result.points).toEqual([
      { x: 0, y: 30 },
      { x: 0.1, y: 10 },
      { x: 0.30000000000000004, y: 0 },
    ]);
    expect(((30 - 10) / 0.1) * 0.2).toBeCloseTo(((10 - 0) / 0.2) * 0.8);
    expect(wallProfile(layers, 0, 30).heatFlux).toBe(-40);
    expect(wallProfile(layers, 30, 30).heatFlux).toBe(0);
  });

  it('rejects a missing wall, zero conductivity and invalid heating bounds', () => {
    expect(() => wallProfile([], 30, 0)).toThrow();
    expect(() =>
      wallProfile([{ name: 'Zero', thickness: 1, conductivity: 0 }], 30, 0),
    ).toThrow();
    expect(() =>
      heatingStages(1, 10, 120, {
        solidCapacity: 1,
        liquidCapacity: 1,
        vapourCapacity: 1,
        fusion: 1,
        vaporisation: 1,
      }),
    ).toThrow();
  });
});
