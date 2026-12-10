import { compileExpression } from '../../engine/expr.ts';
import {
  equalDimensions,
  parseUnit,
} from '../../engine/templates/instantiate.ts';

/** Evaluate the displayed equation with unit-bearing bindings from its symbols table. */
export function checkFormulaDimensions(
  tex: string,
  units: Record<string, string>,
) {
  const values = Object.fromEntries(
    Object.entries(units).map(([name, unit]) => [name, parseUnit(unit)]),
  );
  const sides = tex.split('=');
  if (sides.length < 2)
    throw new Error('Give an equation with two sides to compare.');
  const dimensions = sides.map((side) => {
    let expression = side
      .replace(/\\(?:left|right)\b|\\[,;! ]/gu, '')
      .replace(/\\(?:cdot|times)\b/gu, '*')
      .replace(/\\dot\s*\{(\p{L})\}/gu, '$1dot')
      .replace(/_\{\\mathrm\{(\p{L}+)\}\}/gu, '_$1');
    // Convert the innermost fractions and roots first, including nested ones.
    for (;;) {
      const next = expression
        .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/gu, '(($1)/($2))')
        .replace(/\\sqrt\s*\{([^{}]+)\}/gu, 'sqrt($1)');
      if (next === expression) break;
      expression = next;
    }
    expression = expression.replace(/[{}]/gu, (char) =>
      char === '{' ? '(' : ')',
    );
    expression = expression.replace(/\\?\p{L}[\p{L}\p{N}_]*/gu, (symbol) => {
      const name = symbol.startsWith('\\') ? symbol.slice(1) : symbol;
      if (
        Object.hasOwn(values, name) ||
        ['pi', 'sqrt', 'sin', 'cos', 'tan', 'ln', 'log'].includes(name)
      )
        return name;
      const variables = name.match(/[\p{L}\p{N}_]/gu) ?? [];
      return variables.every((variable) => Object.hasOwn(values, variable))
        ? variables.join('*')
        : symbol;
    });
    const result = compileExpression(expression).evaluate(values);
    if (typeof result !== 'number' && typeof result !== 'object')
      throw new Error('The equation must describe quantities.');
    return result;
  });
  const first = dimensions[0];
  if (
    first === undefined ||
    dimensions.some((side) => !equalDimensions(first, side))
  )
    throw new Error('The sides of the equation have incompatible dimensions.');
}
