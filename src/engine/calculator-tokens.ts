import { fromSuperscript, normaliseMinus } from '../units/notation.ts';

const tokenPattern =
  /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|ANS|RCL|STO|pi|sqrt|root|log|ln|exp|asin|acos|atan|sin|cos|tan|[A-FMXYe.+*/^(),-]/guy;

/** Tokenise linear calculator entries for replay and physical key instructions. */
export function calculatorTokens(input: string): string[] {
  const expression = normaliseMinus(input.trim())
    .replaceAll('÷', '/')
    .replace(/(?<=[\d.])\s*EXP\s*(?=[+-]?\d)/giu, 'e')
    .replace(
      /(?<=[\d.])\s*×\s*10([⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/gu,
      (_, exponent: string) => `e${fromSuperscript(exponent)}`,
    )
    .replaceAll('×', '*')
    .replaceAll('π', 'pi')
    .replaceAll('√', 'sqrt')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .replaceAll('⁻¹', '^(-1)');
  const tokens = [...expression.matchAll(tokenPattern)].map(([token]) => token);
  if (!expression || expression.length > 256 || tokens.join('') !== expression)
    throw new SyntaxError(
      'Enter a calculator expression of up to 256 characters.',
    );
  return tokens.filter((token) => token.trim());
}
