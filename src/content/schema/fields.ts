import { z } from 'zod';

export const Text = z.string().min(1, 'Enter a non-empty value.');
export const Percent = z.number().min(0).max(100);

/** Report every occurrence of a key after its first appearance. */
export function reportDuplicates<T>(
  items: readonly T[],
  key: (item: T) => string | number,
  report: (item: T, index: number) => void,
) {
  const seen = new Set<string | number>();
  items.forEach((item, index) => {
    const value = key(item);
    if (seen.has(value)) report(item, index);
    seen.add(value);
  });
}

function decimalParts(value: number) {
  const [coefficient = '', power = '0'] = value.toExponential().split('e');
  const [whole = '', fraction = ''] = coefficient.split('.');
  return {
    integer: BigInt(whole + fraction),
    exponent: Number(power) - fraction.length,
  };
}

/** Compare JSON decimal marks and weights exactly, without floating-point addition. */
export function hasTotal(values: readonly number[], total: number): boolean {
  const expected = decimalParts(total);
  const parts = values.map(decimalParts);
  const exponent = parts.reduce(
    (lowest, part) => Math.min(lowest, part.exponent),
    expected.exponent,
  );
  const scale = (part: ReturnType<typeof decimalParts>) =>
    part.integer * 10n ** BigInt(part.exponent - exponent);
  return parts.reduce((sum, part) => sum + scale(part), 0n) === scale(expected);
}
