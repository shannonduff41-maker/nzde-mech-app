import {
  formatNumber,
  fromSuperscript,
  normaliseMinus,
  readNumber,
  readValue,
  rejectUnderflow,
  requireFinite,
  toSuperscript,
} from './notation.ts';
import { math, quantity } from '../engine/math.ts';

import type { Notation } from './notation.ts';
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
      .replace(/[ΩΩ]/gu, 'ohm')
      .replace(/\br(?=\s*\/\s*min\b)/gu, 'rev')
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
    const tonneSymbols = symbol.match(
      /\b(?:[A-Za-z]{1,2}t|[A-Za-z]+tonne)\b/gu,
    );
    if (tonneSymbols?.some((token) => !math.Unit.isValuelessUnit(token))) {
      throw new Error(
        `Invalid unit "${symbol}". Use t, kt, Mt or Gt for tonnes.`,
        { cause },
      );
    }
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
  if (symbol === '' || symbol === '1') return dimensionless(q, unit);
  return convertToUnit(q, unitQuantity(1, symbol), symbol, unit);
}

function dimensionless(q: Quantity, unit: string) {
  if (typeof q === 'number') return q;
  if (q.dimensions.some((power) => power !== 0)) differentDimensions(unit);
  return q.value;
}

/** Prepare repeated numeric reads in one answer unit with the usual conversion checks. */
export function prepareQuantityMagnitude(unit: string) {
  const symbol = normaliseUnit(unit);
  if (symbol === '' || symbol === '1')
    return (q: Quantity) => {
      amount(q);
      return dimensionless(q, unit);
    };
  const target = unitQuantity(1, symbol);
  const converted = new Map<number, number>();
  return (q: Quantity) => {
    amount(q);
    const kind = conversionKind(q, target, unit);
    if (typeof q !== 'number' && kind === 'absolute')
      return absoluteInUnit(q, symbol).toNumber();

    // Once the source is checked, a linear conversion depends only on its
    // coherent value and the fixed target. Keep signed zero on the direct path.
    const value = typeof q === 'number' ? q : q.value;
    if (value === 0) return linearInUnit(value, target, symbol).toNumber();
    const previous = converted.get(value);
    if (previous !== undefined) return previous;
    const magnitude = linearInUnit(value, target, symbol).toNumber();
    if (converted.size < 512) converted.set(value, magnitude);
    return magnitude;
  };
}

function conversionKind(q: Quantity, target: Unit, unit: string) {
  if (typeof q === 'number') {
    if (target.dimensions.some((power) => power !== 0))
      differentDimensions(unit);
    return undefined;
  }
  if (!q.equalBase(target)) differentDimensions(unit);
  const kind = temperatureKind(q);
  if (kind !== temperatureKind(target)) {
    throw new Error(
      'Cannot convert between an absolute temperature and a temperature difference.',
    );
  }
  return kind;
}

function absoluteInUnit(q: Unit, symbol: string) {
  const converted = q.to(symbol);
  amount(converted);
  return converted;
}

function linearInUnit(value: number, target: Unit, symbol: string) {
  // A compound temperature factor is linear, even if its symbol is °C.
  return unitQuantity(
    rejectUnderflow(value / target.value, value !== 0),
    symbol,
  );
}

function convertToUnit(
  q: Quantity,
  target: Unit,
  symbol: string,
  unit: string,
): Unit {
  const kind = conversionKind(q, target, unit);
  if (typeof q !== 'number' && kind === 'absolute')
    return absoluteInUnit(q, symbol);
  return linearInUnit(typeof q === 'number' ? q : q.value, target, symbol);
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

function coherentQuantity(q: Unit): Unit {
  // The stored value is already in SI. Change only the display components,
  // keeping named derived units within compound expressions.
  const coherent = q.clone();
  coherent.units = q.units.flatMap((component) => {
    const { unit, power } = component;
    if (
      (unit.name === 'degC' && q.units.length === 1 && power === 1) ||
      unit.name === 'deltaK' ||
      unit.name === 'deltaDegC'
    ) {
      return [component];
    }
    const si = math.Unit.UNIT_SYSTEMS.si[unit.base.key];
    const parts =
      si && 'name' in si.unit && typeof si.unit.name === 'string'
        ? quantity(1, si.prefix.name + si.unit.name).units
        : quantity(1, unit.name).toSI().units;
    return parts.map((part) => ({ ...part, power: part.power * power }));
  });
  return coherent;
}

const ohmPrefixes = quantity(1, 'ohm').units.flatMap(({ unit }) =>
  Object.values(unit.prefixes),
);

function displayOhm(symbol: string, prefixName: string): string {
  const prefix = ohmPrefixes.find(({ name }) => name === prefixName);
  if (prefix === undefined) return symbol;
  const short = ohmPrefixes.find(
    ({ name, value }) => name.length <= 2 && value === prefix.value,
  );
  return `${short?.name ?? prefixName}Ω`;
}

function displayUnit(q: Unit): string {
  return q
    .formatUnits()
    .replace(/\s*\/\s*/gu, '/')
    .replace(/\b([A-Za-z]*)ohm\b/gu, displayOhm)
    .replace(/\bdeltaDegC\b/gu, '°C')
    .replace(/\bdeltaK\b/gu, 'K')
    .replace(/\bdegC\b/gu, '°C')
    .replace(/\bdeg\b/gu, '°')
    .replace(/\bu(?!nit\b)(?=[A-Za-zΩ])/gu, 'µ')
    .replace(/\^([+-]?\d+)(?![\d.eE])/gu, (_, power: string) =>
      toSuperscript(power),
    )
    .replaceAll('-', '−');
}

/** Format in NZ SI style. Exponential forms default to coherent SI units. */
export function formatQuantity(
  q: Quantity,
  options: FormatQuantityOptions = {},
): string {
  const { magnitude, unit } = formatQuantityParts(q, options);
  return magnitude + unit;
}

/** Format the magnitude and its suffix, including the SI space where required. */
export function formatQuantityParts(
  q: Quantity,
  options: FormatQuantityOptions = {},
  numberFormat = formatNumber,
  includeUnit = true,
): { magnitude: string; unit: string } {
  const notation = options.notation ?? 'fixed';
  let display = q;
  if (options.unit !== undefined) {
    display = convertQuantity(q, options.unit);
  } else if (typeof q !== 'number' && notation !== 'fixed') {
    display = coherentQuantity(q);
  }
  return {
    magnitude: numberFormat(amount(display), options.sigFigs, notation),
    unit: includeUnit ? unitSuffix(display) : '',
  };
}

function unitSuffix(display: Quantity): string {
  const unit = typeof display === 'number' ? '' : displayUnit(display);
  return unit === '' || unit === '°' ? unit : ` ${unit}`;
}

/** Reuse the validated target unit and format its suffix only when requested. */
export function prepareQuantityFormatter(
  options: FormatQuantityOptions,
  numberFormat = formatNumber,
  includeUnit = true,
) {
  const { unit, sigFigs, notation = 'fixed' } = options;
  const symbol = unit === undefined ? '' : normaliseUnit(unit);
  if (unit === undefined || symbol === '' || symbol === '1')
    return (q: Quantity) =>
      formatQuantityParts(q, options, numberFormat, includeUnit);

  const target = unitQuantity(1, symbol);
  const suffix = includeUnit ? unitSuffix(target) : '';
  const formatted = new Map<number, string>();
  return (q: Quantity) => {
    // Equivalent display components already carry the requested scale. Compare
    // the full powers and prefixes, since formatted symbols can hide precision.
    const sameUnit =
      typeof q !== 'number' &&
      q.units.length === target.units.length &&
      q.units.every((component, index) => {
        const expected = target.units[index];
        return (
          expected?.unit === component.unit &&
          expected.prefix === component.prefix &&
          expected.power === component.power
        );
      });
    const value = amount(q);
    const magnitude = sameUnit
      ? value
      : amount(convertToUnit(q, target, symbol, unit));
    let text = formatted.get(magnitude);
    if (text === undefined) {
      text = numberFormat(magnitude, sigFigs, notation);
      // A compiled placeholder often sees the same few values across seeds.
      if (formatted.size < 128) formatted.set(magnitude, text);
    }
    return { magnitude: text, unit: suffix };
  };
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
