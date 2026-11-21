import {
  formatNumber,
  fromSuperscript,
  normaliseMinus,
  readNumber,
  readValue,
  rejectUnderflow,
  requireFinite,
  toSuperscript,
} from './notation';
import { quantity } from '../engine/math';

import type { Notation } from './notation';
import type { Unit } from 'mathjs';

/** A mathjs quantity shared with the expression engine, or a bare scalar. */
export type Quantity = Unit | number;

/** Presentation settings applied after conversion, with three significant figures by default. */
export interface FormatQuantityOptions {
  unit?: string;
  sigFigs?: number;
  notation?: Notation;
}

function normaliseUnit(text: string): string {
  const symbol = normaliseMinus(text.trim());
  if (/\b(?:[a-z]*h[2₂]o|head)\b/iu.test(symbol)) {
    throw new Error(
      'Convert head to pressure using the specified fluid density and gravity.',
    );
  }
  return (
    symbol
      .replace(/[µμ]/gu, 'u')
      .replace(/\bdelta_degC\b|Δ\s*(?:°C|degC)\b/gu, 'deltaDegC')
      .replace(/\bdelta_K\b|Δ\s*K\b/gu, 'deltaK')
      .replaceAll('°C', 'degC')
      .replaceAll('°', 'deg')
      .replaceAll('·', '*')
      .replace(/\s+/gu, ' ')
      .replace(/[⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu, (power) => `^${fromSuperscript(power)}`)
      .replace(
        /(^|[\s*/(])([A-Za-z][A-Za-z\d]*)([+-]\d+)(?=$|[\s*/()])/gu,
        '$1$2^$3',
      )
      // mathjs needs a numerator when a reciprocal follows the numeric value.
      .replace(/^(?:1\s*)?\//u, 'm^0 /')
  );
}

function amount(q: Quantity): number {
  if (typeof q === 'number') return requireFinite(q);
  requireFinite(q.value);
  return requireFinite(q.toNumeric());
}

function unitQuantity(value: number, symbol: string): Unit {
  // Unit(value, symbol) accepts and discards an embedded numeric value.
  if (!/^[A-Za-z(]/u.test(symbol)) throw new Error(`Invalid unit "${symbol}".`);
  let q: Unit;
  try {
    q = quantity(value, symbol);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Invalid unit "${symbol}". ${detail}`, { cause });
  }
  if (!q.dimensions.every(Number.isFinite)) {
    throw new RangeError('Unit dimensions must be finite.');
  }
  amount(q);
  rejectUnderflow(q.value, value !== 0);
  return q;
}

function temperatureKind(q: Quantity): 'absolute' | 'delta' | undefined {
  if (typeof q === 'number' || !q.hasBase('TEMPERATURE')) return undefined;
  const [component] = q.units;
  if (q.units.length !== 1 || component?.power !== 1) return 'delta';
  return component.unit.name === 'deltaK' || component.unit.name === 'deltaDegC'
    ? 'delta'
    : 'absolute';
}

/** Construct a signed temperature difference in kelvins or degrees Celsius. */
export function temperatureDelta(
  value: number,
  scale: 'K' | '°C' | 'degC',
): Unit {
  return unitQuantity(
    requireFinite(value),
    scale === 'K' ? 'deltaK' : 'deltaDegC',
  );
}

/** Parse a number with optional units, including explicit temperature differences. */
export function parseQuantity(input: string): Quantity {
  const text = input.trim();
  const delta = /^delta\s+/iu.exec(text);
  const body = delta ? text.slice(delta[0].length) : text;
  if (/^[+−-]?(?:NaN|Infinity|∞)/iu.test(body)) requireFinite(NaN);
  const parts = readNumber(body);
  if (!parts) throw new Error('Enter a number followed by its unit.');
  const value = readValue(parts.mantissa, parts.exponent);
  const symbol = normaliseUnit(parts.unit);
  if (delta) {
    if (symbol !== 'K' && symbol !== 'degC') {
      throw new Error('Use K or °C for a temperature difference.');
    }
    return temperatureDelta(value, symbol);
  }
  return symbol === '' || symbol === '1' ? value : unitQuantity(value, symbol);
}

function differentDimensions(unit: string): never {
  throw new Error(`Quantity has incompatible dimensions for "${unit}".`);
}

/** Convert to an equivalent unit without rounding. Use 1 for a dimensionless result. */
export function convertQuantity(q: Quantity, unit: string): Quantity {
  amount(q);
  const symbol = normaliseUnit(unit);
  if (symbol === '' || symbol === '1') {
    if (typeof q === 'number') return q;
    if (q.dimensions.some((power) => power !== 0)) differentDimensions(unit);
    return q.value;
  }

  const target = unitQuantity(1, symbol);
  if (typeof q === 'number') {
    if (target.dimensions.some((power) => power !== 0))
      differentDimensions(unit);
    return unitQuantity(rejectUnderflow(q / target.value, q !== 0), symbol);
  }
  if (!q.equalBase(target)) differentDimensions(unit);
  const kind = temperatureKind(q);
  if (kind !== temperatureKind(target)) {
    throw new Error(
      'Cannot convert between an absolute temperature and a temperature difference.',
    );
  }
  if (kind === 'absolute') {
    const converted = q.to(symbol);
    amount(converted);
    return converted;
  }
  // A compound temperature factor is linear, even if its symbol is °C.
  return unitQuantity(
    rejectUnderflow(q.value / target.value, q.value !== 0),
    symbol,
  );
}

/** Add a temperature difference to an absolute temperature in its original scale. */
export function addTemperatureDelta(
  temperature: Quantity,
  delta: Quantity,
): Unit {
  if (
    typeof temperature === 'number' ||
    temperatureKind(temperature) !== 'absolute' ||
    typeof delta === 'number' ||
    temperatureKind(delta) !== 'delta'
  ) {
    throw new Error(
      'Expected an absolute temperature and a temperature difference.',
    );
  }
  const symbol = temperature.formatUnits();
  amount(delta);
  const value =
    amount(temperature) + delta.value / unitQuantity(1, symbol).value;
  return unitQuantity(value, symbol);
}

function displayUnit(symbol: string): string {
  return symbol
    .replace(/\s*\/\s*/gu, '/')
    .replace(/\bdeltaDegC\b/gu, 'Δ°C')
    .replace(/\bdeltaK\b/gu, 'ΔK')
    .replace(/\bdegC\b/gu, '°C')
    .replace(/\bdeg\b/gu, '°')
    .replace(/\bu(?!nit\b)(?=[A-Za-z])/gu, 'µ')
    .replace(/\^([+-]?\d+)(?![\d.eE])/gu, (_, power: string) =>
      toSuperscript(power),
    );
}

/** Format in NZ SI style, preserving the quantity's units unless a target is supplied. */
export function formatQuantity(
  q: Quantity,
  options: FormatQuantityOptions = {},
): string {
  const display =
    options.unit === undefined ? q : convertQuantity(q, options.unit);
  const number = formatNumber(
    amount(display),
    options.sigFigs,
    options.notation ?? 'fixed',
  );
  const unit =
    typeof display === 'number' ? '' : displayUnit(display.formatUnits());
  if (unit === '' || unit === '°') return number + unit;
  return `${number} ${unit}`;
}

function hasNotation(
  input: string,
  maxMantissa: number,
  exponentStep: number,
): boolean {
  const parts = readNumber(input);
  if (parts?.exponent === undefined) return false;
  const mantissa = Math.abs(Number(parts.mantissa));
  const exponent = Number(parts.exponent);
  if (!Number.isSafeInteger(exponent) || exponent % exponentStep !== 0)
    return false;
  if (mantissa === 0 ? exponent !== 0 : mantissa < 1 || mantissa >= maxMantissa)
    return false;
  try {
    parseQuantity(input);
    return true;
  } catch {
    return false;
  }
}

/** Check for an explicit power of ten, a mantissa in [1, 1000), and an exponent divisible by three. */
export function isEngineeringNotation(input: string): boolean {
  return hasNotation(input, 1000, 3);
}

/** Check for an explicit integer power of ten and a mantissa in [1, 10). */
export function isScientificNotation(input: string): boolean {
  return hasNotation(input, 10, 1);
}
