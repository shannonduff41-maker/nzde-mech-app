const superscriptCharacters = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻';
const exponentCharacters = '0123456789+-';

export function fromSuperscript(text: string): string {
  return text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/gu, (character) =>
    exponentCharacters.charAt(superscriptCharacters.indexOf(character)),
  );
}

export function toSuperscript(text: string): string {
  return text.replace(/[\d+-]/gu, (character) =>
    superscriptCharacters.charAt(exponentCharacters.indexOf(character)),
  );
}

export function normaliseMinus(text: string): string {
  return text.replaceAll('−', '-');
}

// Grouped fractional digits start from the decimal point. Unit expressions
// are parsed separately, so the numeric grammar never evaluates input.
const groupSpace = String.raw`[ \u2009\u202f]`;
const integer = String.raw`(?:\d{1,3}(?:${groupSpace}\d{3}(?!\d))+|\d+)`;
const groupedFraction = String.raw`\d{3}(?:${groupSpace}\d{3})*${groupSpace}\d{1,3}(?!\d)`;
const decimal = String.raw`(?:${groupedFraction}|\d*)`;
const mantissaPattern = String.raw`[+-]?(?:${integer}(?:\.${decimal})?|\.(?:${groupedFraction}|\d+))`;
const power = String.raw`\s*[×xX*]\s*10(?:\s*\^\s*([+-]?\d+)|([⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))`;
const numberPattern = new RegExp(
  String.raw`^(${mantissaPattern})(?:[eE]([+-]?\d+)|${power})?\s*(.*)$`,
  'su',
);

export function readNumber(input: string) {
  const [, coefficient, eExponent, caretExponent, unicodeExponent, unit = ''] =
    numberPattern.exec(normaliseMinus(input.trim())) ?? [];
  if (coefficient === undefined) return undefined;
  const mantissa = coefficient.replace(/\s/gu, '');
  const exponent = eExponent ?? caretExponent ?? unicodeExponent;
  return {
    mantissa,
    exponent: exponent === undefined ? undefined : fromSuperscript(exponent),
    unit,
  };
}

export function requireFinite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError('Quantity must have a finite numeric value.');
  }
  return value;
}

export function readValue(mantissa: string, exponent = '0'): number {
  const value = requireFinite(Number(`${mantissa}e${exponent}`));
  return rejectUnderflow(value, /[1-9]/u.test(mantissa));
}

export function rejectUnderflow(value: number, nonZero: boolean): number {
  if (value === 0 && nonZero) {
    throw new RangeError(
      'Quantity is too small to represent as a finite non-zero number.',
    );
  }
  return value;
}

export type Notation = 'fixed' | 'engineering' | 'scientific';

function groupDigits(integer: string, fraction: string): string {
  const whole =
    integer.length >= 5
      ? integer.replace(/\B(?=(?:\d{3})+$)/gu, '\u2009')
      : integer;
  const decimal =
    fraction.length >= 5
      ? fraction.replace(/\d{3}(?=\d)/gu, '$&\u2009')
      : fraction;
  return decimal === '' ? whole : `${whole}.${decimal}`;
}

export function formatNumber(
  value: number,
  sigFigs: number | undefined,
  notation: Notation,
): string {
  const precision = sigFigs ?? 3;
  if (!Number.isInteger(precision) || precision < 1 || precision > 100) {
    throw new RangeError(
      'Significant figures must be an integer from 1 to 100.',
    );
  }

  // Use the shortest round-trip decimal to recognise ties such as 9.995,
  // whose binary value is slightly below the decimal halfway point.
  const absolute = Math.abs(value);
  const [short = '', shortExponent = '0'] = absolute.toExponential().split('e');
  const shortDigits = short.replace('.', '');
  let exponential = absolute.toExponential(precision - 1);
  if (shortDigits.length === precision + 1 && shortDigits.endsWith('5')) {
    const rounded = String(BigInt(shortDigits.slice(0, precision)) + 1n);
    const carry = rounded.length - precision;
    exponential = `${rounded.charAt(0)}.${rounded.slice(1, precision)}e${String(Number(shortExponent) + carry)}`;
  }
  requireFinite(Number(exponential));
  const [coefficient = '', exponent = '0'] = exponential.split('e');
  const scientificExponent = Number(exponent);
  const digits = coefficient.replace('.', '');
  const displayExponent =
    notation === 'fixed'
      ? 0
      : notation === 'engineering'
        ? 3 * Math.floor(scientificExponent / 3)
        : scientificExponent;
  const position = scientificExponent - displayExponent + 1;
  const integer =
    position <= 0 ? '0' : digits.slice(0, position).padEnd(position, '0');
  let fraction =
    position <= 0 ? '0'.repeat(-position) + digits : digits.slice(position);
  if (sigFigs === undefined) fraction = fraction.replace(/0+$/u, '');

  const sign = value < 0 ? '−' : '';
  const suffix =
    notation === 'fixed'
      ? ''
      : ` × 10${toSuperscript(String(displayExponent))}`;
  return `${sign}${groupDigits(integer, fraction)}${suffix}`;
}
