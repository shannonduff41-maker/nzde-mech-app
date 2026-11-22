import { describe, expect, it } from 'vitest';

import { analyseBeam, beamReactions, beamSectionAt } from './beam';

import type { BeamModel } from './beam';

const mixed: BeamModel = {
  length: 8,
  points: [{ at: 2, force: 12 }],
  distributed: [{ from: 0, to: 8, rate: 2 }],
};

describe('simply supported beam', () => {
  it('balances an eccentric point load and a full-span UDL', () => {
    // Moments about A: 8 B = 12 × 2 + 16 × 4. Vertical equilibrium: A + B = 28.
    expect(beamReactions(mixed)).toEqual({ a: 17, b: 11 });
    const { sections, extrema } = analyseBeam(mixed);
    expect(sections).toEqual([
      { from: 0, to: 2, shear: 17, moment: 0, rate: 2 },
      { from: 2, to: 8, shear: 1, moment: 30, rate: 2 },
    ]);
    const [left, right] = sections;
    if (!left || !right)
      throw new Error('Expected a section on each side of the point load');
    const beforeLoad = beamSectionAt(left, 2);
    expect(right.shear - beforeLoad.shear).toBe(-12);
    expect(right.moment).toBe(beforeLoad.moment);
    expect(beamSectionAt(right, 8)).toEqual({ shear: -11, moment: 0 });
    expect(beamSectionAt(right, 2.5).shear).toBe(0);
    // V = 1 − 2(x − 2) after the point load, hence peak M at 2.5 m.
    expect(extrema.momentMax).toEqual({ at: 2.5, value: 30.25 });
    expect(extrema.momentMin.value).toBe(0);
    expect(extrema.shearMax.value).toBe(17);
    expect(extrema.shearMin.value).toBe(-11);
  });

  it('adds overlapping rates and full-length self-weight', () => {
    const model = {
      length: 6,
      points: [],
      distributed: [
        { from: 1, to: 4, rate: 2 },
        { from: 2, to: 5, rate: 3 },
      ],
      selfWeight: 1,
    };
    // Resultants 6 at 2.5, 9 at 3.5 and 6 at 3, all kN and m.
    const { reactions, sections } = analyseBeam(model);
    expect(reactions).toEqual({ a: 10.25, b: 10.75 });
    expect(sections.map(({ rate }) => rate)).toEqual([1, 3, 6, 4, 1]);
  });

  it('includes signed reactions and negative bending on an overhang', () => {
    const { reactions, extrema } = analyseBeam({
      length: 6,
      supports: { a: 0, b: 4 },
      points: [{ at: 6, force: 8 }],
      distributed: [],
    });
    expect(reactions).toEqual({ a: -4, b: 12 });
    expect(extrema.momentMin).toEqual({ at: 4, value: -16 });
    expect(extrema.momentMax.value).toBe(0);
  });

  it('combines coincident actions and handles unloaded sections', () => {
    const model = {
      length: 4,
      points: [
        { at: 0, force: 4 },
        { at: 2, force: 6 },
        { at: 2, force: 2 },
      ],
      distributed: [],
    };
    const { sections, extrema } = analyseBeam(model);
    expect(sections.map(({ shear }) => shear)).toEqual([4, -4]);
    expect(extrema.momentMax).toEqual({ at: 2, value: 8 });
    expect(analyseBeam({ ...model, points: [] }).extrema.momentMax.value).toBe(
      0,
    );
  });
});
