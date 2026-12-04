import { describe, expect, it } from 'vitest';

import {
  calculate,
  calculatorDisplay,
  calculatorMemory,
  calculatorEntry,
  calculatorRegisters,
} from './calculator';

describe('fx-991ES PLUS-style reference calculations', () => {
  // Closed-form arithmetic, special angles and powers, independently of the sandbox.
  it.each([
    ['2+3*4', 14, '14'],
    ['(2+3)*4', 20, '20'],
    ['-3^2', -9, '−9'],
    ['-3²', -9, '−9'],
    ['1÷2π', 1 / (2 * Math.PI), '0.1591549431'],
    ['6÷2(1+2)', 1, '1'],
    ['6÷2sin(30)', 6, '6'],
    ['24/2(3)^2*4', 16 / 3, '5.333333333'],
    ['12÷(1+1)√(9)', 2, '2'],
    ['6÷2e', 3 / Math.E, '1.103638324'],
    ['8/2*3', 12, '12'],
    ['(-3)^2', 9, '9'],
    ['2^3^2', 512, '512'],
    ['2^-3', 0.125, '0.125'],
    ['sqrt(81)', 9, '9'],
    ['root(-27,3)', -3, '−3'],
    ['(-8)^(1/3)', -2, '−2'],
    ['(-8)^(1 / (3)) + 5', 3, '3'],
    ['27^(1/3)', 3, '3'],
    ['(-4)²', 16, '16'],
    ['(2+3)⁻¹', 0.2, '0.2'],
    ['root(16,4)', 2, '2'],
    ['log(1000)', 3, '3'],
    ['ln(e^2)', 2, '2'],
    ['exp(0)', 1, '1'],
    ['10^(-2)', 0.01, '0.01'],
    ['2.5EXP3', 2500, '2500'],
    ['2.5×10⁻³', 0.0025, '2.5 × 10⁻³'],
    ['2EXP-3 + 3e-3', 0.005, '5 × 10⁻³'],
    ['sin(30)', 0.5, '0.5'],
    ['cos(60)', 0.5, '0.5'],
    ['tan(45)', 1, '1'],
    ['sin(-90)', -1, '−1'],
    ['cos(270)', 0, '0'],
    ['asin(0.5)', 30, '30'],
    ['acos(-0.5)', 120, '120'],
    ['atan(1)', 45, '45'],
    ['sin(acos(0)/3)', 0.5, '0.5'],
    ['sin(pi/6)', 0.5, '0.5', 'rad'],
    ['cos(pi)', -1, '−1', 'rad'],
    ['atan(1)', Math.PI / 4, '0.7853981634', 'rad'],
    ['1/7', 1 / 7, '0.1428571429'],
    ['9999999999+1', 1e10, '1 × 10¹⁰'],
  ] satisfies [string, number, string, ('deg' | 'rad')?][])(
    '%s',
    (expression, expected, display, angle?: 'deg' | 'rad') => {
      const result = calculate(expression, {
        angle: angle ?? 'deg',
        ans: 0,
        memory: 0,
      });
      expect(result).toBeCloseTo(expected, 13);
      expect(calculatorDisplay(result)).toBe(display);
    },
  );

  it('chains ANS and memory at internal precision', () => {
    const state: Parameters<typeof calculate>[1] = {
      angle: 'deg',
      ans: 0,
      memory: 0,
    };
    const ans = calculate('1/7', state);
    expect(ans).toBe(0.142857142857143);
    expect(calculatorDisplay(calculate('ANS*7', { ...state, ans }))).toBe('1');
    const memory = calculatorMemory('add', 2, ans);
    expect(calculate('M*7', { ...state, memory })).toBe(15);
    expect(calculatorMemory('subtract', memory, ans)).toBe(2);
    expect(calculatorMemory('store', memory, ans)).toBe(ans);
    expect(calculatorMemory('clear', memory, ans)).toBe(0);
  });

  it('matches Norm 1, Norm 2, SCI and engineering examples across exponent boundaries', () => {
    expect(calculatorDisplay(1 / 200, 'norm-2')).toBe('0.005');
    expect(calculatorDisplay(1 / 7, 'scientific', 5)).toBe('1.4286 × 10⁻¹');
    expect(calculatorDisplay(0, 'scientific', 3)).toBe('0.00 × 10⁰');
    expect(calculatorDisplay(1234, 'engineering')).toBe('1.234 × 10³');
    expect(calculatorDisplay(0.123, 'engineering')).toBe('123 × 10⁻³');
    expect(calculatorDisplay(999.99999999e-6, 'engineering')).toBe('1 × 10⁻³');
    expect(calculatorDisplay(9999999999.9)).toBe('1 × 10¹⁰');
    expect(calculatorDisplay(1e-9, 'norm-2')).toBe('0.000000001');
    expect(calculatorDisplay(1e-10, 'norm-2')).toBe('1 × 10⁻¹⁰');
    expect(calculatorDisplay(0)).toBe('0');
  });

  it.each([
    '',
    '2;3',
    '2=3',
    '1/0',
    'sqrt(-1)',
    'a+1',
    'pi[1]',
    'unit(1,m)',
    'sin(1,2)',
    'tan(90)',
    'asin(2)',
    'sin(1e10)',
    '1e100',
    '1e-100',
    '1e-999',
    '1e999',
    '1+'.repeat(130),
  ])('rejects out-of-range or unsupported input %s', (expression) => {
    expect(() =>
      calculate(expression, { angle: 'deg', ans: 0, memory: 0 }),
    ).toThrow();
  });
  it('handles degree and radian quadrants', () => {
    expect(
      calculate('cos(pi/2)+sin(2*pi)', { angle: 'rad', ans: 0, memory: 0 }),
    ).toBe(0);
    expect(() =>
      calculate('tan(3*pi/2)', { angle: 'rad', ans: 0, memory: 0 }),
    ).toThrow();
    expect(() =>
      calculate('sin(157079633)', { angle: 'rad', ans: 0, memory: 0 }),
    ).toThrow();
    expect(calculate('tan(-135)', { angle: 'deg', ans: 0, memory: 0 })).toBe(1);
    expect(() => calculatorMemory('add', 9e99, 9e99)).toThrow();
  });
});

it('stores and recalls each fx-991ES PLUS-style register at internal precision', () => {
  let state = calculatorRegisters;
  for (const [index, id] of [
    'A',
    'B',
    'C',
    'D',
    'E',
    'F',
    'X',
    'Y',
    'M',
  ].entries()) {
    const result = calculatorEntry(
      `${String(index + 1)} / 7 STO ${id}`,
      'deg',
      state,
    );
    state = result;
    expect(calculatorEntry(`RCL ${id} * 7`, 'deg', state).ans).toBeCloseTo(
      index + 1,
      13,
    );
  }
  expect(
    calculatorEntry('A + B + C + D + E + F + X + Y + M', 'deg', state).ans,
  ).toBeCloseTo(45 / 7, 13);
  expect(calculatorEntry('RCL A', 'deg', calculatorRegisters).ans).toBe(0);
  expect(
    calculatorEntry('18÷2A', 'deg', {
      ...calculatorRegisters,
      variables: { A: 3 },
    }).ans,
  ).toBe(3);
  expect(
    calculatorEntry('48÷(2)RCL A²', 'deg', {
      ...calculatorRegisters,
      variables: { A: 2 },
    }).ans,
  ).toBe(6);
  expect(() => calculatorEntry('2 STO Z', 'deg', state)).toThrow();
});
