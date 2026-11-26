const WORD_SIZE = 2 ** 32;
const SAMPLE_SIZE = 2 ** 53;

/** A reproducible random stream for sampling template parameters. */
export interface Rng {
  /** Draw a number in [0, 1). */
  next(): number;
  /** Draw an integer between the two inclusive safe-integer bounds. */
  int(min: number, max: number): number;
  /** Draw from min + k × step without exceeding max. */
  range(min: number, max: number, step: number): number;
  /** Draw one element from a non-empty list. */
  choice<T>(values: readonly T[]): T;
  /** Return a Fisher–Yates permutation without mutating the input. */
  shuffle<T>(values: readonly T[]): T[];
  /** Draw from the 1–2–5 series between positive inclusive bounds. */
  niceNumber(min: number, max: number): number;
  /** Start a keyed child stream independently of the parent’s draw position. */
  fork(key: string): Rng;
}

function hashKey(key: string, seed: number): number {
  let hash = 0x811c9dc5 ^ seed;
  for (let index = 0; index < key.length; index++) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

function mixWord(word: number): number {
  word = Math.imul(word ^ (word >>> 16), 0x85ebca6b);
  word = Math.imul(word ^ (word >>> 13), 0xc2b2ae35);
  return (word ^ (word >>> 16)) >>> 0;
}

// Small Fast Counter PRNG with 32-bit state words and wraparound arithmetic.
function sfc32(a: number, b: number, c: number, d: number): () => number {
  return () => {
    const result = (a + b + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + result) | 0;
    return result >>> 0;
  };
}

function decimalParts(value: number): {
  coefficient: bigint;
  exponent: number;
} {
  const [mantissa = '', power = '0'] = value.toString().split('e');
  const [whole = '', fraction = ''] = mantissa.split('.');
  return {
    coefficient: BigInt(whole + fraction),
    exponent: Number(power) - fraction.length,
  };
}

function decimalGrid(min: number, max: number, step: number) {
  const low = decimalParts(min);
  const high = decimalParts(max);
  const increment = decimalParts(step);
  const exponent = Math.min(low.exponent, high.exponent, increment.exponent);
  const scaled = (part: ReturnType<typeof decimalParts>) =>
    part.coefficient * 10n ** BigInt(part.exponent - exponent);
  return {
    start: scaled(low),
    end: scaled(high),
    stride: scaled(increment),
    exponent,
  };
}

/** Check membership on the same decimal grid used for seeded range sampling. */
export function rangeContains(
  value: number,
  min: number,
  max: number,
  step: number,
): boolean {
  if (!Number.isFinite(value) || value < min || value > max) return false;
  const { start, end, stride } = decimalGrid(min, value, step);
  return (end - start) % stride === 0n;
}

function decade(value: number): number {
  const { coefficient, exponent } = decimalParts(value);
  return exponent + coefficient.toString().length - 1;
}

function createStream(seed: number): Rng {
  const nextWord = sfc32(
    mixWord(seed),
    mixWord(seed + 0x9e3779b9),
    mixWord(seed + 0x3c6ef372),
    mixWord(seed + 0xdaa66d2b),
  );

  function int(min: number, max: number): number {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) {
      throw new RangeError('Integer bounds must be ordered safe integers.');
    }
    const span = max - min;
    if (span >= SAMPLE_SIZE) {
      throw new RangeError('Integer interval contains more than 2^53 values.');
    }

    const count = span + 1;
    const sampleSize = count <= WORD_SIZE ? WORD_SIZE : SAMPLE_SIZE;
    const limit = sampleSize - (sampleSize % count);
    let sample: number;
    // Discard the incomplete final group so each integer has the same probability.
    do {
      const word = nextWord();
      sample =
        sampleSize === WORD_SIZE
          ? word
          : (word >>> 11) * WORD_SIZE + nextWord();
    } while (sample >= limit);

    return min + (sample % count);
  }

  function choice<T>(values: readonly T[]): T {
    const index = int(0, values.length - 1);
    const selected = values.slice(index, index + 1);
    if (!(0 in selected))
      throw new RangeError('Cannot choose a missing array element.');
    return selected[0];
  }

  return {
    next: () => nextWord() / WORD_SIZE,
    int,
    range(min, max, step) {
      if (
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        !Number.isFinite(step) ||
        max < min ||
        step <= 0
      ) {
        throw new RangeError(
          'Range bounds must be finite and ordered, with a positive step.',
        );
      }
      // Count the steps in decimal integers so aligned endpoints are included.
      const { start, end, stride, exponent } = decimalGrid(min, max, step);
      const last = (end - start) / stride;
      const index = int(0, Number(last));
      return Number(
        `${String(start + BigInt(index) * stride)}e${String(exponent)}`,
      );
    },
    choice,
    shuffle<T>(values: readonly T[]): T[] {
      const shuffled: T[] = [];
      // Inside-out Fisher–Yates adds one element at a time to the permutation.
      for (const [index, value] of values.entries()) {
        const target = int(0, index);
        if (target === index) {
          shuffled.push(value);
        } else {
          shuffled.push(...shuffled.splice(target, 1, value));
        }
      }
      return shuffled;
    },
    niceNumber(min, max) {
      if (
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min <= 0 ||
        max < min
      ) {
        throw new RangeError(
          'Preferred-number bounds must be positive, finite and ordered.',
        );
      }
      const candidates: number[] = [];
      const lastDecade = decade(max);
      for (let exponent = decade(min); exponent <= lastDecade; exponent++) {
        for (const digit of [1, 2, 5]) {
          const candidate = Number(`${String(digit)}e${String(exponent)}`);
          if (candidate >= min && candidate <= max) candidates.push(candidate);
        }
      }
      if (candidates.length === 0)
        throw new RangeError('Interval contains no 1–2–5 number.');
      return choice(candidates);
    },
    fork: (key) => createStream(hashKey(key, seed)),
  };
}

/** Start a deterministic stream from a template ID and an unsigned 32-bit seed. */
export function seedFrom(templateId: string, seed: number): Rng {
  if (!Number.isInteger(seed) || seed < 0 || seed >= WORD_SIZE) {
    throw new RangeError('Seed must be an unsigned 32-bit integer.');
  }
  return createStream(hashKey(templateId, seed));
}
