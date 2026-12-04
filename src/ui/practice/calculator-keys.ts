import { calculatorTokens } from '../../engine/calculator-tokens';

interface Key {
  cap: string;
  spoken: string;
}

const key = (cap: string, spoken = cap): Key => ({ cap, spoken });
const shift = key('SHIFT', 'Shift');
const right = key('→', 'right arrow');
const negative = key('(−)', 'negative sign');
const operators: Readonly<Record<string, Key>> = {
  '+': key('+', 'plus'),
  '-': key('−', 'minus'),
  '*': key('×', 'multiply'),
  '/': key('÷', 'divide'),
  '(': key('(', 'open parenthesis'),
  ')': key(')', 'close parenthesis'),
};
const functions = /^(?:sqrt|root|exp|ln|log|a?sin|a?cos|a?tan)$/u;
const registers = /^[A-FMXY]$/u;

function matchingClose(tokens: readonly string[], start: number) {
  let depth = 1;
  for (let i = start + 1; i < tokens.length; i++) {
    if (tokens[i] === '(') depth++;
    if (tokens[i] === ')') depth--;
    if (depth === 0) return i;
  }
  throw new SyntaxError('Unclosed calculator argument.');
}

function numberKeys(token: string) {
  const [mantissa = '', exponent] = token.split(/[eE]/u);
  return [
    ...Array.from(mantissa, (character) =>
      character === '.' ? key('.', 'decimal point') : key(character),
    ),
    ...(exponent === undefined
      ? []
      : [
          key('×10ˣ', 'times ten to the power of'),
          ...(exponent.startsWith('-') ? [negative] : []),
          ...Array.from(exponent.replace(/^[+-]/u, ''), (character) =>
            key(character),
          ),
        ]),
  ];
}

function exponentEnd(tokens: readonly string[], start: number): number {
  const token = tokens[start] ?? '';
  if (token === '+' || token === '-') return exponentEnd(tokens, start + 1);
  const open = functions.test(token) ? start + 1 : start;
  const end =
    tokens[open] === '(' ? matchingClose(tokens, open) + 1 : start + 1;
  return tokens[end] === '^' ? exponentEnd(tokens, end + 1) : end;
}

function entryKeys(tokens: readonly string[]): Key[] {
  const keys: Key[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i] ?? '';
    if (token === 'STO' || token === 'RCL') {
      const register = tokens[++i] ?? '';
      keys.push(
        ...(token === 'STO'
          ? [shift, key('STO', 'R C L, whose shifted function is store')]
          : [key('RCL', 'recall')]),
        key(register),
      );
    } else if (token === '^') {
      const end = exponentEnd(tokens, i + 1);
      const power = tokens.slice(i + 1, end);
      if (power.length === 1 && power[0] === '2')
        keys.push(key('x²', 'square'));
      else if (power.length === 1 && power[0] === '3')
        keys.push(shift, key('x³', 'cube'));
      else if (power.join('') === '(-1)') keys.push(key('x⁻¹', 'reciprocal'));
      else {
        keys.push(key('x^□', 'power'), ...entryKeys(power), right);
      }
      i = end - 1;
    } else if (functions.test(token)) {
      const end = matchingClose(tokens, i + 1);
      const argument = tokens.slice(i + 2, end);
      if (token === 'root') {
        // The linear notation gives the radicand first. The natural template
        // asks for the index first and uses the arrows to move between fields.
        const comma = argument.findIndex((part, index) => {
          if (part !== ',') return false;
          const prefix = argument.slice(0, index);
          return (
            prefix.filter((part) => part === '(').length ===
            prefix.filter((part) => part === ')').length
          );
        });
        keys.push(
          shift,
          key('ˣ√■', 'nth root'),
          ...entryKeys(argument.slice(comma + 1)),
          right,
          ...entryKeys(argument.slice(0, comma)),
          right,
        );
      } else if (token === 'sqrt' || token === 'exp') {
        keys.push(
          ...(token === 'sqrt'
            ? [key('√■', 'square root')]
            : [shift, key('eˣ', 'e to the power of')]),
          ...entryKeys(argument),
          right,
        );
      } else {
        const inverse = token.startsWith('a');
        keys.push(
          ...(inverse
            ? [shift, key(`${token.slice(1)}⁻¹`, `inverse ${token.slice(1)}`)]
            : [key(token)]),
          ...entryKeys(argument),
          key(')', 'close parenthesis'),
        );
      }
      i = end;
    } else if (token === 'pi') {
      keys.push(shift, key('π', 'pi'));
    } else if (token === 'e') {
      keys.push(key('ALPHA', 'Alpha'), key('e'));
    } else if (token === 'ANS') {
      keys.push(key('Ans', 'previous answer'));
    } else if (registers.test(token)) {
      keys.push(key('ALPHA', 'Alpha'), key(token));
    } else if (
      token === '-' &&
      (i === 0 || /^[+*/^,(-]$/u.test(tokens[i - 1] ?? ''))
    ) {
      keys.push(negative);
    } else {
      const operator = operators[token];
      keys.push(...(operator ? [operator] : numberKeys(token)));
    }
  }
  return keys;
}

/** Translate validated linear notation to the physical Math mode key sequence. */
export function calculatorKeys(source: string): Key[] {
  const tokens = calculatorTokens(source);
  return [
    ...entryKeys(tokens),
    ...(tokens.includes('STO') ? [] : [key('=', 'equals')]),
  ];
}
