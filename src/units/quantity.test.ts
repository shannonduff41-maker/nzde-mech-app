import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  addTemperatureDelta,
  convertQuantity,
  formatQuantity,
  isEngineeringNotation,
  isScientificNotation,
  parseQuantity,
  prepareQuantityFormatter,
  prepareQuantityMagnitude,
  temperatureDelta,
} from './index';
import { formatNumber } from './notation';
import { compileExpression, quantity } from '../engine/expr';

import type { Quantity } from './index';
import type { Notation } from './notation';

function amount(q: Quantity): number {
  return typeof q === 'number' ? q : q.toNumber();
}

describe('parseQuantity and convertQuantity', () => {
  it.each([
    ['12.5 kN/m', 'N/m', 12_500],
    ['200000 Pa', 'kPa', 200],
    ['8 N/mm^2', 'MPa', 8],
    ['8 N·mm⁻²', 'MPa', 8],
    ['8 N mm-2', 'MPa', 8],
    ['8 N mm−2', 'MPa', 8],
    ['8 N*mm^-2', 'MPa', 8],
    ['8 N mm^−2', 'MPa', 8],
    ['8 N · mm⁻²', 'MPa', 8],
    ['8 N * mm-2', 'MPa', 8],
    ['8 N / mm²', 'MPa', 8],
    ['8 N / mm ^ +2', 'MPa', 8],
    ['8 N/mm⁺²', 'MPa', 8],
    ['-8N/mm²', 'GPa', -0.008],
    ['8 MPa', 'N·mm⁻²', 8],
    ['1 GPa', 'N mm-2', 1000],
    ['20 °C', 'K', 293.15],
    ['20°C', 'degC', 20],
    ['293 K', '°C', 19.85],
    ['273.15 K', '°C', 0],
    ['-273.15 °C', 'K', 0],
    ['−40 °C', '°C', -40],
    ['0 degC', 'K', 273.15],
    ['1.2e3 W', 'W', 1200],
    ['1.2E+3W', 'kW', 1.2],
    ['0.72 nW', 'W', 0.72e-9],
    ['720 × 10⁻¹² W', 'nW', 0.72],
    ['7.2 × 10^-10 W', 'nW', 0.72],
    ['7.2 x 10 ^ −10 W', 'nW', 0.72],
    ['7.2X10^-10 W', 'nW', 0.72],
    ['7.2*10^-10 W', 'nW', 0.72],
    ['2 × 10⁺³ W', 'kW', 2],
    ['2 × 10¹² W', 'TW', 2],
    ['+0.5 μm', 'nm', 500],
    ['.5 µm', 'nm', 500],
    ['.5 um', 'nm', 500],
    ['1 mm', 'µm', 1000],
    ['1 μs', 'µs', 1],
    ['180deg', 'rad', Math.PI],
    ['180°', 'rad', Math.PI],
    ['180 °', 'rad', Math.PI],
    ['1 rad', '°', 180 / Math.PI],
    ['90\u00a0°', 'rad', Math.PI / 2],
    ['\t+2.\tN\n', 'mN', 2000],
    ['101\u2009300 Pa', 'kPa', 101.3],
    ['101\u202f300 Pa', 'kPa', 101.3],
    ['101 300 Pa', 'kPa', 101.3],
    ['8 N\u2009mm⁻²', 'MPa', 8],
    ['.123\u2009456 m', 'm', 0.123456],
    ['0.123\u2009456 m', 'm', 0.123456],
    ['1\u2009234\u2009567.123\u202f45 m', 'm', 1_234_567.12345],
    ['1 t', 'kg', 1000],
    ['2 tonne', 'g', 2_000_000],
    ['1250 kg', 't', 1.25],
    ['1 kt', 't', 1000],
    ['2 Mt', 'kg', 2e9],
    ['3 Gt', 'kg', 3e12],
    ['2 kg', 'kt', 2e-6],
    ['2 Mt/km²', 'kg/m²', 2000],
    ['1 mmHg', 'Pa', 133.322],
    ['760 mmHg', 'kPa', 101.32472],
    ['266.644 Pa', 'mmHg', 2],
    ['1 kWh', 'J', 3_600_000],
    ['1 kWh', 'MJ', 3.6],
    ['1 MJ', 'kWh', 1 / 3.6],
    ['1 kW h', 'MJ', 3.6],
    ['1 kW·h', 'MJ', 3.6],
    ['2 unit', 'MJ', 7.2],
    ['1 kWh', 'unit', 1],
    ['1 bar', 'Pa', 100_000],
    ['36 km/h', 'm/s', 10],
    ['2 h', 's', 7200],
    ['120 s', 'min', 2],
    ['1 L', 'm³', 0.001],
    ['1 mL', 'cm³', 1],
    ['5 g/cm³', 'kg/m³', 5000],
    ['1 kJ/(kg·K)', 'J/(kg K)', 1000],
    ['1 W/(m·°C)', 'W/(m K)', 1],
    ['1 W/(m·Δ°C)', 'W/(m K)', 1],
    ['5 ΔK', '°C m/m', 5],
    ['1 m', '°C m/°C', 1],
    ['2 kg·m/s²', 'N', 2],
    ['5 kg*m^2/s^3', 'W', 5],
    ['3 kg/(m s²)', 'Pa', 3],
    ['5 m²/s²', 'J/kg', 5],
    ['5 kN·m', 'J', 5000],
    ['3 A·s', 'C', 3],
    ['1 µA', 'A', 1e-6],
    ['4 V/A', 'ohm', 4],
    ['10 Ω', 'ohm', 10],
    ['10 Ω', 'ohm', 10],
    ['10 mΩ', 'Ω', 0.01],
    ['2 kΩ', 'Ω', 2000],
    ['2 MΩ', 'kΩ', 2000],
    ['1 µΩ', 'mΩ', 0.001],
    ['4700 Ω', 'kΩ', 4.7],
    ['5 Ω·m', 'mΩ m', 5000],
    ['8 Ω⁻¹', 'S', 8],
    ['8 Ω−1', 'S', 8],
    ['1500 rpm', 'rad/s', 50 * Math.PI],
    ['1500 r/min', 'rad/s', 50 * Math.PI],
    ['1500 rev/min', 'rad/s', 50 * Math.PI],
    ['1500 rev / min', 'rad/s', 50 * Math.PI],
    ['10 rev/s', 'rpm', 600],
    ['10 rev/s', 'r/min', 600],
    ['10 rev/s', 'rev/min', 600],
    ['1 rev', 'rad', 2 * Math.PI],
    ['1 rev', 'deg', 360],
    ['5 W/A', 'V', 5],
    ['50 s⁻¹', 'Hz', 50],
    ['50 /s', 'Hz', 50],
    ['1 Hz', '1/s', 1],
    ['50 Hz', '/s', 50],
    ['1 mm/m', '1', 0.001],
    ['1 m⁰', '1', 1],
    ['1', '1', 1],
    ['4 1', '1', 4],
    ['2500', 'mm/m', 2_500_000],
  ])('converts %s to %s', (input, target, expected) => {
    const actual = amount(convertQuantity(parseQuantity(input), target));
    if (expected === 0) expect(actual).toBe(0);
    else expect(Math.abs(actual / expected - 1)).toBeLessThan(1e-12);
  });

  it.each([
    ['', /number/u],
    ['  ', /number/u],
    ['N', /number/u],
    ['NaN Pa', /finite/u],
    ['+Infinity Pa', /finite/u],
    ['−Infinity Pa', /finite/u],
    ['1e309 Pa', /finite/u],
    ['-1e309', /finite/u],
    ['1 × 10³⁰⁹ W', /finite/u],
    ['1e308 kW', /finite/u],
    ['1e-320 µm', /too small/u],
    ['1e-400 m', /too small/u],
    ['0 m^1e309', /finite/u],
    ['1,000 Pa', /unit/u],
    ['1 mt', /use t, kt, Mt or Gt/iu],
    ['1 ut', /use t, kt, Mt or Gt/iu],
    ['1 µt', /use t, kt, Mt or Gt/iu],
    ['1 nt', /use t, kt, Mt or Gt/iu],
    ['1 Pt', /use t, kt, Mt or Gt/iu],
    ['1 Tt', /use t, kt, Mt or Gt/iu],
    ['1 ct/m²', /use t, kt, Mt or Gt/iu],
    ['1 millitonne', /use t, kt, Mt or Gt/iu],
    ['3.5.6 Pa', /unit/u],
    ['1 00 Pa', /unit/u],
    ['1 0000 Pa', /unit/u],
    ['1 unknown', /unit/u],
    ['1 N/', /unit/u],
    ['1 N/(m s', /unit/u],
    ['1 m^', /unit/u],
    ['1 mH2O', /density and gravity/u],
    ['1 mH₂O', /density and gravity/u],
    ['1 m head', /density and gravity/u],
    ['1 cmH2O', /density and gravity/u],
    ['1 mmh2o', /density and gravity/u],
    ['delta 5 m', /temperature/u],
    ['delta 5', /temperature/u],
    ['1e+ m', /unit/u],
    ['7 × 10⁻ W', /unit/u],
  ])('rejects %j with %s', (input, message) => {
    expect(() => parseQuantity(input)).toThrow(message);
  });

  it.each([
    ['1 m', 's', /dimension/u],
    ['1 t', 'mt', /use t, kt, Mt or Gt/iu],
    ['1 kg', 'ut', /use t, kt, Mt or Gt/iu],
    ['1 rpm', 'Hz', /dimension/u],
    ['1 Ω', 'V', /dimension/u],
    ['1 m', '1', /dimension/u],
    ['1', 'm', /dimension/u],
    ['1 Pa', 'm head', /density and gravity/u],
    ['1 Pa', 'mH2O', /density and gravity/u],
    ['1 m', '2 cm', /unit/u],
    ['1 m', 'bogus', /unit/u],
    ['1 m', 'm^1e309', /finite/u],
    ['1e306 m', 'mm', /finite/u],
    ['-1e306 m', 'mm', /finite/u],
    ['1e306 m/m', 'mm/m', /finite/u],
    ['1e-320 m', 'Gm', /too small/u],
    ['20 °C', 'W', /dimension/u],
    ['20 °C', 'delta_K', /absolute/u],
    ['20 K', 'm K/m', /absolute/u],
    ['delta 5 K', 'K', /absolute/u],
    ['5 Δ°C', '°C', /absolute/u],
  ])('rejects conversion from %s to %s', (input, target, message) => {
    expect(() => convertQuantity(parseQuantity(input), target)).toThrow(
      message,
    );
  });

  it.each([NaN, Infinity, -Infinity])(
    'rejects a non-finite scalar or unit (%s)',
    (value) => {
      for (const q of [value, quantity(value, 'm')]) {
        expect(() => convertQuantity(q, 'm')).toThrow(/finite/u);
        expect(() => formatQuantity(q)).toThrow(/finite/u);
      }
    },
  );

  it.each([
    ['1500 rpm', 'rad/s', 50 * Math.PI],
    ['10 rev/s', 'rpm', 600],
    ['1 kt', 'kg', 1e6],
    ['2 Mt', 'kg', 2e9],
    ['3 Gt', 'kg', 3e12],
  ])('shares %s with the expression engine', (source, unit, expected) => {
    const result = compileExpression(source).evaluate();
    if (typeof result !== 'object') throw new Error('Expected a quantity');
    expect(
      Math.abs(amount(convertQuantity(result, unit)) / expected - 1),
    ).toBeLessThan(1e-12);
  });

  it.each(['mt', 'ut', 'Tt', 'millitonne'])(
    'rejects unsupported tonne spelling %s in the shared registry',
    (symbol) => {
      expect(() => quantity(1, symbol)).toThrow(/not found/u);
      expect(() => compileExpression(`1 ${symbol}`).evaluate()).toThrow(
        /Undefined symbol/u,
      );
    },
  );

  it('shares the units registry and accepts expression results', () => {
    const result = compileExpression(
      '2 kWh + consumption + to(1 t, "t") * factor',
    ).evaluate({
      consumption: parseQuantity('1 unit'),
      factor: quantity(3600, 'J/kg'),
    });
    if (typeof result !== 'object')
      throw new Error('Expected an energy quantity');
    expect(formatQuantity(result, { unit: 'MJ' })).toBe('14.4 MJ');
    expect(quantity(1, 'mmHg').toNumber('Pa')).toBe(133.322);
    expect(quantity(1, 'unit').toNumber('J')).toBe(3_600_000);
    expect(() => compileExpression('1 cmH2O').evaluate()).toThrow(
      /Undefined symbol/u,
    );
    expect(() => compileExpression('unit("1 mmH2O")').evaluate()).toThrow(
      /not found/u,
    );
  });
});

describe('absolute temperatures and differences', () => {
  it.each([
    ['20 °C', 'delta 5 K', '25 °C'],
    ['20 °C', '5 delta_degC', '25 °C'],
    ['20 °C', '5 Δ°C', '25 °C'],
    ['20 °C', 'delta 5 °C', '25 °C'],
    ['20 °C', '5 ΔK', '25 °C'],
    ['20 °C', '5 delta_K', '25 °C'],
    ['293.15 K', '-5 Δ°C', '288.15 K', 5],
    ['20 °C', '5 m K/m', '25 °C'],
    ['2000 mK', '1 ΔK', '3000 mK'],
    ['20 °C', '-20 ΔK', '0 °C'],
  ])('adds %s and %s as %s', (absolute, delta, expected, sigFigs?: number) => {
    const result = addTemperatureDelta(
      parseQuantity(absolute),
      parseQuantity(delta),
    );
    expect(
      formatQuantity(result, sigFigs === undefined ? {} : { sigFigs }),
    ).toBe(expected);
  });

  it.each([
    ['20 °C', '5 °C'],
    ['20 °C', '5 K'],
    ['20 K', '5 m'],
    ['20 K', '5'],
    ['5 ΔK', '4 ΔK'],
    ['20', '5 ΔK'],
    ['20 m', '5 ΔK'],
  ])('rejects adding %s and %s', (absolute, delta) => {
    expect(() =>
      addTemperatureDelta(parseQuantity(absolute), parseQuantity(delta)),
    ).toThrow(/absolute temperature and a temperature difference/u);
  });

  it.each([
    [5, 'K', '5 K'],
    [5, '°C', '5 °C'],
    [-5, 'degC', '−5 °C'],
  ] as const)(
    'constructs a temperature difference of %s %s',
    (value, scale, expected) => {
      expect(formatQuantity(temperatureDelta(value, scale))).toBe(expected);
    },
  );

  it.each([
    ['5 delta_degC', 'ΔK', '5 K'],
    ['delta 5 K', 'delta_degC', '5 °C'],
    ['50 Δ°C', 'delta_degC', '50 °C'],
    ['-5 ΔK', 'delta_degC', '−5 °C'],
  ])('converts %s to %s without a Celsius offset', (input, unit, expected) => {
    expect(formatQuantity(parseQuantity(input), { unit })).toBe(expected);
  });

  it('rejects non-finite temperature inputs and sums', () => {
    expect(() => temperatureDelta(Infinity, 'K')).toThrow(/finite/u);
    expect(() =>
      addTemperatureDelta(quantity(Infinity, 'K'), temperatureDelta(5, 'K')),
    ).toThrow(/finite/u);
    expect(() =>
      addTemperatureDelta(quantity(1e308, 'K'), temperatureDelta(1e308, 'K')),
    ).toThrow(/finite/u);
  });
});

describe('formatNumber', () => {
  it.each([
    [-45.6, 'fixed', '−45.6'],
    [-0.12, 'engineering', '−120 × 10⁻³'],
    [-0.12, 'scientific', '−1.2 × 10⁻¹'],
    [-0, 'fixed', '0'],
  ] satisfies [number, Notation, string][])(
    'formats %s in %s notation as %s',
    (value, notation, expected) => {
      expect(formatNumber(value, undefined, notation)).toBe(expected);
    },
  );
});

describe('formatQuantity', () => {
  it.each([
    ['101300 Pa', { unit: 'kPa', sigFigs: 4 }, '101.3 kPa'],
    ['0.72e-9 W', { notation: 'engineering' }, '720 × 10⁻¹² W'],
    ['0.72 nW', { notation: 'engineering' }, '720 × 10⁻¹² W'],
    ['0.72 nW', { notation: 'scientific' }, '7.2 × 10⁻¹⁰ W'],
    ['12.5 kN/m', { notation: 'engineering' }, '12.5 × 10³ N/m'],
    ['12.5 kN/m', { notation: 'scientific' }, '1.25 × 10⁴ N/m'],
    ['8 N/mm²', { notation: 'engineering' }, '8 × 10⁶ N/m²'],
    ['5 g/cm³', { notation: 'scientific' }, '5 × 10³ kg/m³'],
    ['12 kg', { notation: 'engineering' }, '12 × 10⁰ kg'],
    ['1 Mt', { notation: 'engineering' }, '1 × 10⁹ kg'],
    ['101.3 kPa', { notation: 'scientific' }, '1.01 × 10⁵ Pa'],
    ['2 mL', { notation: 'scientific' }, '2 × 10⁻⁶ m³'],
    ['36 km/h', { notation: 'engineering' }, '10 × 10⁰ m/s'],
    ['1 kWh', { notation: 'scientific' }, '3.6 × 10⁶ J'],
    ['3 W/(m °C)', { notation: 'engineering' }, '3 × 10⁰ W/(m K)'],
    ['0.72 nW', { notation: 'engineering', unit: 'nW' }, '720 × 10⁻³ nW'],
    ['12.5 kN/m', {}, '12.5 kN/m'],
    ['−20 °C', { notation: 'engineering' }, '−20 × 10⁰ °C'],
    ['5 Δ°C', { notation: 'scientific' }, '5 × 10⁰ °C'],
    ['5 ΔK', { notation: 'engineering' }, '5 × 10⁰ K'],
    ['4.7 kohm', {}, '4.7 kΩ'],
    ['4700 Ω', { unit: 'kΩ' }, '4.7 kΩ'],
    ['10 ohm', {}, '10 Ω'],
    ['2 mohm', {}, '2 mΩ'],
    ['2 megaohm', {}, '2 MΩ'],
    ['8 µΩ', {}, '8 µΩ'],
    ['5 Ω m', {}, '5 Ω m'],
    ['2 kΩ', { notation: 'engineering' }, '2 × 10³ Ω'],
    ['1500 rpm', { unit: 'rad/s' }, '157 rad/s'],
    ['10 rev/s', { unit: 'rpm' }, '600 rpm'],
    ['1500 rpm', { notation: 'engineering' }, '157 × 10⁰ rad/s'],
    ['-45.6 kN', {}, '−45.6 kN'],
    ['-5 °C', {}, '−5 °C'],
    ['-2', {}, '−2'],
    ['1 kWh', { unit: 'MJ' }, '3.6 MJ'],
    ['1 kWh', { unit: 'MJ', sigFigs: 3 }, '3.60 MJ'],
    ['1.24 m', { sigFigs: 2 }, '1.2 m'],
    ['-1.26 m', { sigFigs: 2 }, '−1.3 m'],
    ['-1234.567 m', { sigFigs: 6 }, '−1234.57 m'],
    ['101300 Pa', { sigFigs: 4 }, '101\u2009300 Pa'],
    ['-101300 Pa', {}, '−101\u2009000 Pa'],
    ['1234567.123456 m', { sigFigs: 13 }, '1\u2009234\u2009567.123\u2009456 m'],
    ['0.12345 m', { sigFigs: 5 }, '0.123\u200945 m'],
    ['9999 m', { sigFigs: 4 }, '9999 m'],
    ['0.1234 m', { sigFigs: 4 }, '0.1234 m'],
    ['0.000 499 5', { sigFigs: 3 }, '0.000\u2009500'],
    ['9.995 Ω', { sigFigs: 3 }, '10.0 Ω'],
    ['-9.995 Ω', { sigFigs: 3 }, '−10.0 Ω'],
    ['9.994999999999998 Ω', { sigFigs: 3 }, '9.99 Ω'],
    ['12000', { notation: 'scientific', sigFigs: 3 }, '1.20 × 10⁴'],
    ['12000', { notation: 'engineering', sigFigs: 3 }, '12.0 × 10³'],
    ['-0.12 m', { notation: 'engineering', sigFigs: 3 }, '−120 × 10⁻³ m'],
    ['-0.12 m', { notation: 'scientific' }, '−1.2 × 10⁻¹ m'],
    ['999.9 N', { notation: 'engineering', sigFigs: 3 }, '1.00 × 10³ N'],
    ['9.999 N', { notation: 'scientific', sigFigs: 3 }, '1.00 × 10¹ N'],
    ['12 N', { notation: 'engineering' }, '12 × 10⁰ N'],
    ['0 m', { notation: 'scientific', sigFigs: 3 }, '0.00 × 10⁰ m'],
    ['-0', { notation: 'engineering' }, '0 × 10⁰'],
    ['-0', { notation: 'fixed', sigFigs: 3 }, '0.00'],
    ['-0.00012 m', { notation: 'fixed', sigFigs: 3 }, '−0.000\u2009120 m'],
    ['7.1e100 m', { notation: 'scientific' }, '7.1 × 10¹⁰⁰ m'],
    ['5e-324', { notation: 'engineering' }, '4.94 × 10⁻³²⁴'],
    ['1 µm', {}, '1 µm'],
    ['1 unit', {}, '1 unit'],
    ['30 deg', {}, '30°'],
    ['20 degC', {}, '20 °C'],
    ['3 N/mm^2', {}, '3 N/mm²'],
    ['3 W/(m K)', {}, '3 W/(m K)'],
    ['2 kg m/s^2', {}, '2 (kg m)/s²'],
    ['2 s^-1', {}, '2 s⁻¹'],
    ['2 m^0.5', {}, '2 m^0.5'],
    ['2 m^1e-7', {}, '2 m^1e−7'],
    ['1 m^0', {}, '1'],
    ['3', { unit: '1' }, '3'],
  ] satisfies [string, Parameters<typeof formatQuantity>[1], string][])(
    'formats %s with %j as %s',
    (input, options, expected) => {
      expect(formatQuantity(parseQuantity(input), options)).toBe(expected);
    },
  );

  it.each([0, -1, 2.5, 101, NaN, Infinity])(
    'rejects %s significant figures',
    (sigFigs) => {
      expect(() => formatQuantity(1, { sigFigs })).toThrow(
        /significant figures/iu,
      );
    },
  );

  it('rejects non-finite conversions and checks for a numeric value', () => {
    expect(() => formatQuantity(quantity(1e306, 'm'), { unit: 'mm' })).toThrow(
      /finite/u,
    );
    expect(() => formatQuantity(Number.MAX_VALUE, { sigFigs: 1 })).toThrow(
      /finite/u,
    );
    const bareUnit = compileExpression('m').evaluate();
    if (typeof bareUnit !== 'object') throw new Error('Expected a unit');
    expect(() => formatQuantity(bareUnit)).toThrow(/finite/u);
  });
});

describe('prepareQuantityMagnitude', () => {
  it('reads linear scales repeatedly and checks dimensions even for a cached value', () => {
    const inMetres = prepareQuantityMagnitude('m');
    for (const text of ['1725 mm', '1.725 m', '1725 mm', '−0 mm']) {
      const q = parseQuantity(text);
      expect(inMetres(q)).toBe(amount(convertQuantity(q, 'm')));
    }
    expect(() => inMetres(parseQuantity('1.725 s'))).toThrow(
      /incompatible dimensions/u,
    );
  });

  it('checks dimensionless values and keeps absolute and delta temperatures distinct', () => {
    const scalar = prepareQuantityMagnitude('1');
    expect(scalar(3.5)).toBe(3.5);
    expect(() => scalar(parseQuantity('3.5 m'))).toThrow(
      /incompatible dimensions/u,
    );
    expect(() => scalar(Infinity)).toThrow(/finite/u);
    const celsius = prepareQuantityMagnitude('°C');
    const delta = prepareQuantityMagnitude('Δ °C');
    for (const text of ['20 °C', '293.15 K']) {
      const q = parseQuantity(text);
      expect(celsius(q)).toBe(amount(convertQuantity(q, '°C')));
    }
    expect(delta(parseQuantity('delta 20 K'))).toBe(20);
    expect(() => celsius(parseQuantity('delta 20 K'))).toThrow(
      /temperature difference/u,
    );
  });
});

describe('prepareQuantityFormatter', () => {
  it('formats repeated values and conversions while checking each input dimension', () => {
    const format = prepareQuantityFormatter({ unit: 'kN', sigFigs: 3 });
    expect(format(parseQuantity('9.995 kN'))).toEqual({
      magnitude: '10.0',
      unit: ' kN',
    });
    expect(format(parseQuantity('9995 N'))).toEqual({
      magnitude: '10.0',
      unit: ' kN',
    });
    expect(() => format(parseQuantity('9995 Pa'))).toThrow(
      /incompatible dimensions/u,
    );
    expect(format(parseQuantity('7 kN'))).toEqual({
      magnitude: '7.00',
      unit: ' kN',
    });
  });

  it('can render only a magnitude in the current or requested unit', () => {
    const length = parseQuantity('1725 mm');
    const current = prepareQuantityFormatter({}, String, false);
    const metres = prepareQuantityFormatter({ unit: 'm' }, String, false);
    const engineering = prepareQuantityFormatter(
      { notation: 'engineering', sigFigs: 3 },
      undefined,
      false,
    );
    expect(current(length)).toEqual({ magnitude: '1725', unit: '' });
    expect(metres(length)).toEqual({ magnitude: '1.725', unit: '' });
    expect(engineering(length)).toEqual({ magnitude: '1.73 × 10⁰', unit: '' });
    expect(() => metres(parseQuantity('1725 s'))).toThrow(
      /incompatible dimensions/u,
    );
  });

  it('uses the target scale for temperatures and supports unitless output', () => {
    const celsius = prepareQuantityFormatter({ unit: '°C' });
    expect(celsius(parseQuantity('20 °C'))).toEqual({
      magnitude: '20',
      unit: ' °C',
    });
    expect(celsius(parseQuantity('293.15 K'))).toEqual({
      magnitude: '20',
      unit: ' °C',
    });
    const unitless = prepareQuantityFormatter({ unit: '1', sigFigs: 3 });
    expect(unitless(1.5)).toEqual({ magnitude: '1.50', unit: '' });
  });
});

describe('notation validators', () => {
  it.each([
    ['720 × 10⁻¹² W', true, false],
    ['1.2e3 W', true, true],
    ['1.2E+3 W', true, true],
    ['2 × 10⁰', true, true],
    ['0e0', true, true],
    ['0.00 × 10⁰ W', true, true],
    ['0e3', false, false],
    ['1e-3', true, true],
    ['-1.2e-6 m', true, true],
    ['−1.2e-6 m', true, true],
    ['1.2 x 10^3', true, true],
    ['1.2*10^-3', true, true],
    ['9.999e-3', true, true],
    ['10e-3', true, false],
    ['999.99e-3', true, false],
    ['1000e-3', false, false],
    ['0.99e-3', false, false],
    ['1e2', false, true],
    ['1e-1', false, true],
    ['1.2 × 10⁻¹⁰ W', false, true],
    ['1.2 × 10^-10 W', false, true],
    ['1.2 × 10 ^ +12 W', true, true],
    ['1.2 × 10⁺¹² W', true, true],
    ['1.2 W', false, false],
    ['1.2 × 10 W', false, false],
    ['1.2 × 10⁻ W', false, false],
    ['1.2e3.5 W', false, false],
    ['1.2e3 not-a-unit', false, false],
    ['1.2e309 W', false, false],
    ['2e-999 W', false, false],
    ['1e-99999999999999999999999', false, false],
    ['Infinity', false, false],
    ['', false, false],
  ])(
    'classifies %j (engineering %s, scientific %s)',
    (input, engineering, scientific) => {
      expect(isEngineeringNotation(input)).toBe(engineering);
      expect(isScientificNotation(input)).toBe(scientific);
    },
  );
});

describe('round-trip properties', () => {
  const linearUnits = [
    ['Pa', 'mmHg'],
    ['N/mm²', 'MPa'],
    ['km/h', 'm/s'],
    ['unit', 'MJ'],
    ['t', 'kg'],
    ['Mt', 'kg'],
    ['kΩ', 'mΩ'],
    ['rpm', 'rad/s'],
    ['µm', 'nm'],
    ['deg', 'rad'],
    ['kg/(m·s²)', 'kPa'],
    ['delta_degC', 'delta_K'],
  ] satisfies [string, string][];
  const finite = fc.double({ min: 1e-90, max: 1e90, noNaN: true });
  const signed = fc
    .tuple(finite, fc.boolean())
    .map(([v, negative]) => (negative ? -v : v));

  it('converts there and back within 1e-12 relative for linear scales', () => {
    fc.assert(
      fc.property(
        signed,
        fc.constantFrom(...linearUnits),
        (value, [source, target]) => {
          const initial = parseQuantity(`${String(value)} ${source}`);
          const result = amount(
            convertQuantity(convertQuantity(initial, target), source),
          );
          expect(Math.abs(result / value - 1)).toBeLessThanOrEqual(1e-12);
        },
      ),
      { numRuns: 1000, seed: 4104 },
    );
  });

  it('converts there and back within 1e-12 relative for affine scales', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.1, max: 2100, noNaN: true }),
        fc.boolean(),
        (value, celsius) => {
          const [source, target] = celsius ? ['°C', 'K'] : ['K', '°C'];
          const result = amount(
            convertQuantity(
              convertQuantity(
                parseQuantity(`${String(value)} ${source}`),
                target,
              ),
              source,
            ),
          );
          expect(Math.abs(result / value - 1)).toBeLessThanOrEqual(1e-12);
        },
      ),
      { numRuns: 1000, seed: 4104 },
    );
  });

  it('round-trips formatted fixed, scientific and engineering values within 1e-12 relative', () => {
    fc.assert(
      fc.property(
        signed,
        fc.constantFrom('fixed', 'scientific', 'engineering'),
        (value, notation) => {
          const formatted = formatQuantity(quantity(value, 'um'), {
            sigFigs: 15,
            notation,
          });
          expect(
            Math.abs(
              amount(convertQuantity(parseQuantity(formatted), 'um')) / value -
                1,
            ),
          ).toBeLessThanOrEqual(1e-12);
        },
      ),
      { numRuns: 1000, seed: 4104 },
    );
  });
});
