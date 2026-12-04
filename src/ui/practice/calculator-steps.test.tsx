import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { calculatorKeys } from './calculator-keys';
import { CalculatorSteps } from './calculator-steps';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('shows Math mode caps and an accessible sequence that explains register storage', () => {
  const stop = vi.fn();
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: stop,
  }));
  const { unmount } = render(
    <CalculatorSteps
      entries={[
        {
          keys: 'sqrt(2) + A^2 / -3 STO B',
          mode: { angle: 'deg' },
          result: '1.414213562',
        },
        {
          keys: 'sin(pi/6)',
          mode: { angle: 'rad', display: 'sci' },
          result: '0.5',
        },
      ]}
    />,
  );
  expect(screen.getByText(/Math mode \(MthIO, MathO\)/u)).toBeTruthy();
  expect(screen.getByText('√■').tagName).toBe('KBD');
  expect(screen.getByText('x²').tagName).toBe('KBD');
  expect(
    screen.getByText('STO').parentElement?.getAttribute('aria-hidden'),
  ).toBe('true');
  expect(
    screen.getByText(
      /Press square root, 2, right arrow, plus, Alpha, A, square, divide, negative sign, 3, Shift, R C L/u,
    ),
  ).toBeTruthy();
  expect(screen.getByText('S⇔D').tagName).toBe('KBD');
  expect(screen.getByText('the S to D key')).toBeTruthy();
  expect(screen.getByText(/COMP · Rad · Sci 10/u)).toBeTruthy();
  unmount();
  expect(stop).toHaveBeenCalledWith('change', expect.any(Function));
});

test.each([
  [
    '2.5e-3+RCL A+ANS',
    ['2', '.', '5', '×10ˣ', '(−)', '3', '+', 'RCL', 'A', '+', 'Ans', '='],
  ],
  [
    'root(8,3)+exp(2)',
    ['SHIFT', 'ˣ√■', '3', '→', '8', '→', '+', 'SHIFT', 'eˣ', '2', '→', '='],
  ],
  [
    'asin(1)+ln(e)+log(10)',
    [
      'SHIFT',
      'sin⁻¹',
      '1',
      ')',
      '+',
      'ln',
      'ALPHA',
      'e',
      ')',
      '+',
      'log',
      '1',
      '0',
      ')',
      '=',
    ],
  ],
  [
    '(2)^3-4⁻¹+10^6',
    [
      '(',
      '2',
      ')',
      'SHIFT',
      'x³',
      '−',
      '4',
      'x⁻¹',
      '+',
      '1',
      '0',
      'x^□',
      '6',
      '→',
      '=',
    ],
  ],
  ['2^-3^2', ['2', 'x^□', '(−)', '3', 'x²', '→', '=']],
])('translates %s with correct cursor and exponent keys', (source, caps) => {
  expect(calculatorKeys(source).map(({ cap }) => cap)).toEqual(caps);
});

test('rejects an unclosed root field', () => {
  expect(() => calculatorKeys('sqrt(2')).toThrow(
    'Unclosed calculator argument.',
  );
});
