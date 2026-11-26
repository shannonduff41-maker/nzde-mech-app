import { compileExpression } from './expr';
import {
  formatNumber,
  fromSuperscript,
  normaliseMinus,
} from '../units/notation';

export type AngleMode = 'deg' | 'rad';
export type CalculatorNotation =
  'norm-1' | 'norm-2' | 'scientific' | 'engineering';

interface Registers {
  angle: AngleMode;
  ans: number;
  memory: number;
}

const trig = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'];
const tokens =
  /(?:[0-9.+*/^(),\s-]|(?<![a-z])(?:ANS|M|pi|sqrt|root|log|ln|exp|asin|acos|atan|sin|cos|tan)(?![a-z])|[eE])+/u;

function internal(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    Math.abs(value) >= 1e100 ||
    (value !== 0 && Math.abs(value) < 1e-99)
  )
    throw new RangeError(
      'Result is outside the calculator’s real-number range.',
    );
  const rounded = Number(value.toPrecision(15));
  if (Math.abs(rounded) >= 1e100) throw new RangeError('Result is too large.');
  return rounded;
}

/** Evaluate a real scalar formula with the existing restricted expression compiler. */
export function calculate(
  input: string,
  { angle, ans, memory }: Registers,
): number {
  const expression = normaliseMinus(input.trim())
    .replaceAll('÷', '/')
    .replace(/(?<=[\d.])\s*EXP\s*(?=[+-]?\d)/giu, 'e')
    .replace(
      /(?<=[\d.])\s*×\s*10([⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/gu,
      (_, exponent: string) => `e${fromSuperscript(exponent)}`,
    )
    .replaceAll('×', '*')
    .replaceAll('π', 'pi')
    .replaceAll('√', 'sqrt');
  if (
    !expression ||
    expression.length > 256 ||
    tokens.exec(expression)?.[0] !== expression
  )
    throw new SyntaxError(
      'Enter a calculator expression of up to 256 characters.',
    );
  if (
    [...expression.matchAll(/\d(?:\.\d*)?[eE]([+-]?\d+)/gu)].some(
      ([, exponent]) => Math.abs(Number(exponent)) > 99,
    )
  )
    throw new RangeError('Enter an exponent from −99 to 99.');
  const source = expression
    .replace(
      /\b(sin|cos|tan|asin|acos|atan)\s*\(/gu,
      (_, name: string) =>
        `calculatorTrig(${String(trig.indexOf(name))},_angle,`,
    )
    .replace(/\blog\s*\(/gu, 'log10(')
    .replace(/\bln\s*\(/gu, 'log(')
    .replace(/\broot\s*\(/gu, 'nthRoot(');
  return internal(
    compileExpression(source, 'Calculator').evaluate({
      _angle: angle === 'deg' ? 1 : 0,
      ANS: ans,
      M: memory,
    }),
  );
}

export type MemoryKey = 'add' | 'subtract' | 'store' | 'clear';

/** Update the independent memory register without using rounded display values. */
export function calculatorMemory(
  key: MemoryKey,
  memory: number,
  ans: number,
): number {
  switch (key) {
    case 'add':
      return internal(memory + ans);
    case 'subtract':
      return internal(memory - ans);
    case 'store':
      return ans;
    case 'clear':
      return 0;
  }
}

/** Format a result with the fx-82MS ten-digit display or the selected SCI precision. */
export function calculatorDisplay(
  value: number,
  mode: CalculatorNotation = 'norm-1',
  figures = 10,
): string {
  const rounded = Number(
    value.toPrecision(mode === 'scientific' ? figures : 10),
  );
  const absolute = Math.abs(rounded);
  const exponential =
    absolute >= 1e10 ||
    (absolute > 0 && absolute < (mode === 'norm-2' ? 1e-9 : 0.01));
  const notation =
    mode === 'engineering'
      ? mode
      : mode === 'scientific' || exponential
        ? 'scientific'
        : 'fixed';
  const display = formatNumber(
    value,
    mode === 'scientific' ? figures : 10,
    notation,
  ).replaceAll('\u2009', '');
  return mode === 'scientific'
    ? display
    : display.replace(/(\.\d*?[1-9])0+(?= |$)|\.0+(?= |$)/gu, '$1');
}
