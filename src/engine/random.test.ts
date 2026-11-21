import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { seedFrom } from './random';

const seeds = fc.integer({ min: 0, max: 0xffff_ffff });
const sequence = (templateId: string, seed: number) => {
  const stream = seedFrom(templateId, seed);
  return Array.from({ length: 8 }, () => stream.next());
};

describe('seeded randomness', () => {
  it('replays the same sequence for the same template and seed', () => {
    fc.assert(
      fc.property(fc.string(), seeds, (templateId, seed) => {
        expect(sequence(templateId, seed)).toEqual(sequence(templateId, seed));
      }),
    );
  });

  it('separates neighbouring seeds and template IDs', () => {
    fc.assert(
      fc.property(fc.string(), seeds, (templateId, seed) => {
        const original = sequence(templateId, seed);
        expect(original).not.toEqual(sequence(templateId, (seed + 1) >>> 0));
        expect(original).not.toEqual(sequence(templateId + 'x', seed));
        expect(original.every((value) => value >= 0 && value < 1)).toBe(true);
      }),
    );
  });

  // Calculated independently with unsigned integer arithmetic in Python.
  it.each([
    {
      templateId: 'reference',
      seed: 0,
      expected: [163547092, 4108002113, 3690594407, 2553940464],
    },
    {
      templateId: 'reference',
      seed: 1,
      expected: [1723347253, 2911297174, 750143310, 2349430248],
    },
    {
      templateId: 'reference',
      seed: 4101,
      expected: [345979275, 2956982038, 2983165848, 3544637145],
    },
    {
      templateId: 'reference',
      seed: 0xffff_ffff,
      expected: [219701720, 430978999, 1258078520, 4079431412],
    },
    {
      templateId: 'test 🧪',
      seed: 12,
      expected: [146688695, 465295932, 3684584435, 1446656666],
    },
  ])(
    'matches reference words for $templateId and seed $seed',
    ({ templateId, seed, expected }) => {
      const stream = seedFrom(templateId, seed);
      const actual = Array.from(
        { length: expected.length },
        () => stream.next() * 2 ** 32,
      );
      expect(actual).toEqual(expected);
    },
  );

  it('passes a chi-square uniformity check over 10 000 draws', () => {
    const stream = seedFrom('uniformity', 4101);
    const draws = 10_000;
    const bins = 11;
    const observed = new Map<number, number>();
    for (let i = 0; i < draws; i++) {
      const bin = Math.floor(stream.next() * bins);
      observed.set(bin, (observed.get(bin) ?? 0) + 1);
    }
    expect(observed.size).toBe(bins);
    const expected = draws / bins;
    const chiSquare = [...observed.values()].reduce(
      (sum, count) => sum + (count - expected) ** 2 / expected,
      0,
    );
    // For 10 degrees of freedom the survival function is a finite sum.
    const x = chiSquare / 2;
    const p = Math.exp(-x) * (1 + x + x ** 2 / 2 + x ** 3 / 6 + x ** 4 / 24);
    console.info(
      `10 000 draws, df=10, χ²=${chiSquare.toFixed(4)}, p=${p.toFixed(6)}`,
    );
    expect(p).toBeGreaterThan(0.001);
  });

  it('keeps fractional ranges on their step lattice and within bounds', () => {
    const ticks = fc.integer({ min: -1000, max: 1000 });
    fc.assert(
      fc.property(
        seeds,
        ticks,
        ticks,
        fc.integer({ min: 1, max: 50 }),
        (seed, a, b, step) => {
          const min = Math.min(a, b);
          const max = Math.max(a, b);
          const stream = seedFrom('range', seed);
          for (let i = 0; i < 20; i++) {
            const result = stream.range(min / 100, max / 100, step / 100);
            const scaled = Math.round(result * 100);
            expect(result).toBe(scaled / 100);
            expect(scaled).toBeGreaterThanOrEqual(min);
            expect(scaled).toBeLessThanOrEqual(max);
            expect((scaled - min) % step).toBe(0);
          }
        },
      ),
    );
  });

  it('includes an aligned decimal endpoint and respects unaligned maxima', () => {
    const stream = seedFrom('range', 8);
    const samples = (max: number) =>
      new Set(Array.from({ length: 100 }, () => stream.range(0.1, max, 0.1)));
    expect(samples(0.3)).toEqual(new Set([0.1, 0.2, 0.3]));
    expect(samples(0.29)).toEqual(new Set([0.1, 0.2]));
    expect(stream.range(-4, -4, 2)).toBe(-4);
    expect(stream.range(1e-10, 1e-10, 1e-11)).toBe(1e-10);
  });

  it('draws inclusive integers on both sides of the 32-bit boundary', () => {
    const stream = seedFrom('int', 9);
    expect(
      new Set(Array.from({ length: 50 }, () => stream.int(-1, 1))),
    ).toEqual(new Set([-1, 0, 1]));
    expect(stream.int(42, 42)).toBe(42);
    for (let i = 0; i < 40; i++) {
      const value = stream.int(-1, Number.MAX_SAFE_INTEGER - 1);
      expect(Number.isSafeInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(Number.MAX_SAFE_INTEGER - 1);
    }
  });

  it('selects values and shuffles without changing the input', () => {
    const values = Object.freeze(['a', 'b', 'b', 'c', undefined]);
    const stream = seedFrom('sampling', 4101);
    const original = [...values];
    expect(
      new Set(Array.from({ length: 100 }, () => stream.choice(values))),
    ).toEqual(new Set(values));
    expect(stream.shuffle(values).sort()).toEqual([...original].sort());
    expect(stream.shuffle([])).toEqual([]);
    expect(values).toEqual(original);
  });

  it('draws only preferred engineering numbers within the interval', () => {
    const stream = seedFrom('nice', 0);
    expect(
      new Set(Array.from({ length: 100 }, () => stream.niceNumber(0.19, 2.1))),
    ).toEqual(new Set([0.2, 0.5, 1, 2]));
    expect(stream.niceNumber(0.1, 0.1)).toBe(0.1);
    expect(stream.niceNumber(Number.MIN_VALUE, Number.MIN_VALUE)).toBe(
      Number.MIN_VALUE,
    );
  });

  it('forks reproducible nested streams independently of parent draws', () => {
    const root = seedFrom('root', 12);
    const reference = seedFrom('root', 12);
    const child = root.fork('params');
    expect(child.next()).toBe(reference.fork('params').next());
    expect(root.next()).toBe(reference.next());
    expect(root.fork('params').next()).toBe(reference.fork('params').next());
    expect(root.fork('params').fork('retry').next()).toBe(
      reference.fork('params').fork('retry').next(),
    );
    expect(root.fork('params').next()).not.toBe(root.fork('choices').next());
    expect(root.fork('params').fork('retry').next()).not.toBe(
      root.fork('retry').next(),
    );
  });

  it('rejects invalid seeds and sampling intervals', () => {
    for (const seed of [-1, 1.25, 0x1_0000_0000]) {
      expect(() => seedFrom('invalid', seed)).toThrow(RangeError);
    }
    const stream = seedFrom('invalid', 0);
    for (const [min, max] of [
      [0.5, 1],
      [0, Infinity],
      [2, 1],
      [-1, Number.MAX_SAFE_INTEGER],
    ]) {
      expect(() => stream.int(min ?? 0, max ?? 0)).toThrow(RangeError);
    }
    expect(() => stream.range(Infinity, 1, 1)).toThrow(RangeError);
    expect(() => stream.range(0, NaN, 1)).toThrow(RangeError);
    expect(() => stream.range(0, 1, Infinity)).toThrow(RangeError);
    expect(() => stream.range(2, 1, 1)).toThrow(RangeError);
    expect(() => stream.range(0, 1, 0)).toThrow(RangeError);
    expect(() => stream.range(0, 1, 1e-20)).toThrow(RangeError);
    expect(() => stream.choice([])).toThrow(RangeError);
    const sparse: string[] = [];
    sparse.length = 1;
    expect(() => stream.choice(sparse)).toThrow(RangeError);
    expect(() => stream.niceNumber(0, 1)).toThrow(RangeError);
    expect(() => stream.niceNumber(1, Infinity)).toThrow(RangeError);
    expect(() => stream.niceNumber(2, 1)).toThrow(RangeError);
    expect(() => stream.niceNumber(3, 4)).toThrow(RangeError);
  });
});
