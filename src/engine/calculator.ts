import { calculatorTokens } from './calculator-tokens.ts';
import { compileExpression } from './expr.ts';
import { math, parse } from './math.ts';
import { formatNumber } from '../units/notation.ts';

import type { MathNode } from 'mathjs';

export type AngleMode = 'deg' | 'rad';
export type CalculatorNotation =
  'norm-1' | 'norm-2' | 'scientific' | 'engineering';

interface Registers {
  angle: AngleMode;
  ans: number;
  memory: number;
  variables?: Partial<Record<Register, number>>;
}

export const calculatorRegisterNames = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'X',
  'Y',
  'M',
] as const;
export type Register = (typeof calculatorRegisterNames)[number];

interface CalculatorState {
  ans: number;
  memory: number;
  variables: Partial<Record<Register, number>>;
}

export const calculatorRegisters: CalculatorState = {
  ans: 0,
  memory: 0,
  variables: {},
};

function realCubeRoots(source: string) {
  function unwrap(node: MathNode): MathNode {
    return math.isParenthesisNode(node) ? unwrap(node.content) : node;
  }
  function isNumber(node: MathNode | undefined, value: number) {
    if (!node) return false;
    const term = unwrap(node);
    return math.isConstantNode(term) && term.value === value;
  }
  if (!source.includes('^') || !source.includes('/')) return source;
  function transform(node: MathNode): MathNode {
    if (math.isOperatorNode(node) && node.fn === 'pow') {
      const [base, power] = node.args;
      const exponent = power && unwrap(power);
      if (
        base &&
        math.isOperatorNode(exponent) &&
        exponent.fn === 'divide' &&
        isNumber(exponent.args[0], 1) &&
        isNumber(exponent.args[1], 3)
      )
        return new math.FunctionNode('nthRoot', [
          base.transform(transform),
          new math.ConstantNode(3),
        ]);
    }
    return node;
  }
  return parse(source)
    .transform(transform)
    .toString({ parenthesis: 'all', implicit: 'show' });
}

const trig = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'];
const registerPattern = /^[A-FMXY]$/u;
const valueName = /^(?:[A-FMXYe]|pi|ANS)$/u;

function sourceFor(tokens: readonly string[]) {
  return tokens
    .map((token, index) => {
      if (token === 'RCL' && registerPattern.test(tokens[index + 1] ?? ''))
        return '';
      const previous = tokens[index - 1];
      // Group a bare divisor so mathjs cannot apply its special a/b c rule.
      // Keep register and constant names separate from neighbouring digits or names.
      if ((previous === '/' && /^[.\d]/u.test(token)) || valueName.test(token))
        return `(${token})`;
      return token;
    })
    .join(' ');
}

/** Find omitted multiplication in a divisor that lacks explicit grouping. */
export function hasImplicitDivisor(input: string): boolean {
  if (!/[÷/]/u.test(input)) return false;
  const { expression } = splitStore(input);
  const tokens = calculatorTokens(expression);
  if (
    !tokens.some((token, index) => {
      const next = tokens[index + 1] ?? '';
      return (
        (/^[.\d)]/u.test(token) || valueName.test(token)) &&
        /^(?:\(|[a-zA-FMXY]|ANS|RCL)/u.test(next) &&
        !(next === '(' && /^[a-z]{2,}/u.test(token) && token !== 'pi')
      );
    })
  )
    return false;
  let found = false;
  parse(sourceFor(tokens)).traverse((node) => {
    if (!math.isOperatorNode(node) || node.fn !== 'divide') return;
    const rhs = node.args[1];
    if (math.isOperatorNode(rhs) && rhs.implicit) found = true;
  });
  return found;
}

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
  { angle, ans, memory, variables }: Registers,
): number {
  const tokens = calculatorTokens(input);
  if (
    tokens.some(
      (token, index) =>
        token === 'STO' ||
        (token === 'RCL' && !registerPattern.test(tokens[index + 1] ?? '')),
    )
  )
    throw new SyntaxError('Use a named register after RCL.');
  if (
    tokens.some((token) => {
      const exponent = /\d[eE]([+-]?\d+)$/u.exec(token)?.[1];
      return exponent !== undefined && Math.abs(Number(exponent)) > 99;
    })
  )
    throw new RangeError('Enter an exponent from −99 to 99.');
  const source = sourceFor(tokens)
    .replace(
      /\b(sin|cos|tan|asin|acos|atan)\s*\(/gu,
      (_, name: string) =>
        `calculatorTrig(${String(trig.indexOf(name))},_angle,`,
    )
    .replace(/\blog\s*\(/gu, 'log10(')
    .replace(/\bln\s*\(/gu, 'log(')
    .replace(/\broot\s*\(/gu, 'nthRoot(');
  return internal(
    compileExpression(realCubeRoots(source), 'Calculator').evaluate({
      ...Object.fromEntries(
        calculatorRegisterNames.map((name) => [name, variables?.[name] ?? 0]),
      ),
      _angle: angle === 'deg' ? 1 : 0,
      ANS: ans,
      M: memory,
    }),
  );
}

function splitStore(input: string) {
  const store = /\s+STO\s+([A-FXYM])\s*$/u.exec(input);
  return {
    expression: store ? input.slice(0, store.index) : input,
    register: calculatorRegisterNames.find((name) => name === store?.[1]),
  };
}

/** Replay one linear entry, optionally storing its result in a named register. */
export function calculatorEntry(
  input: string,
  angle: AngleMode,
  state: CalculatorState,
): CalculatorState {
  const { expression, register } = splitStore(input);
  const ans = calculate(expression, { ...state, angle });
  return {
    ans,
    memory: register === 'M' ? ans : state.memory,
    variables:
      register && register !== 'M'
        ? { ...state.variables, [register]: ans }
        : state.variables,
  };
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

/** Format a result with the fx-991ES PLUS-style ten-digit display or the selected SCI precision. */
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
