import { disabled, math, parse } from './math.ts';

import type { EvalFunction, MathNode, Unit } from 'mathjs';

export { quantity } from './math.ts';

/** A scalar or engineering quantity accepted by the expression engine. */
export type ExpressionValue = number | boolean | string | Unit;

/** A validated expression ready to use with template parameter and step bindings. */
export interface CompiledExpression {
  /** Referenced symbols, excluding built-in scalar constants and function names. */
  readonly symbols: readonly string[];
  /** Render the validated syntax tree, optionally substituting dependency signatures. */
  signature(dependencies?: ReadonlyMap<string, string>): string;
  /** Evaluate with the supplied own-property bindings. */
  evaluate(scope?: Readonly<Record<string, ExpressionValue>>): ExpressionValue;
}

/** A failure with its file, full expression and one-based character position. */
export class ExpressionError extends Error {
  readonly file: string;
  readonly expression: string;
  readonly position: number;

  constructor(
    file: string,
    expression: string,
    position: number,
    detail: string,
    options?: ErrorOptions,
  ) {
    super(
      `${file} (character ${String(position)}): ${detail}\nExpression: ${expression}`,
      options,
    );
    this.name = 'ExpressionError';
    this.file = file;
    this.expression = expression;
    this.position = position;
  }
}

const functions = new Set([
  'sqrt',
  'nthRoot',
  'calculatorTrig',
  'beamReactionA',
  'pow',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan2',
  'log',
  'log10',
  'exp',
  'abs',
  'min',
  'max',
  'round',
  'unit',
  'to',
]);
const operators = new Set([
  'add',
  'subtract',
  'multiply',
  'divide',
  'mod',
  'unaryPlus',
  'unaryMinus',
  'pow',
  'to',
  'equal',
  'unequal',
  'smaller',
  'larger',
  'smallerEq',
  'largerEq',
  'and',
  'or',
  'xor',
  'not',
]);
const constants = new Set(['pi', 'e', 'true', 'false']);
const syntaxTokens = new Map([
  ['AccessorNode', '.'],
  ['ArrayNode', '['],
  ['AssignmentNode', '='],
  ['BlockNode', ';'],
  ['ConditionalNode', '?'],
  ['FunctionAssignmentNode', '='],
  ['ObjectNode', '{'],
  ['RangeNode', ':'],
]);

interface CachedExpression {
  code: EvalFunction;
  symbols: readonly string[];
  ast: MathNode;
}

const cache = new Map<string, CachedExpression>();

function tokenPosition(expression: string, token: string): number {
  // Match whole tokens, skipping quoted strings and comments.
  const tokens =
    /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|#[^\r\n]*|[\p{L}_$][\p{L}\p{N}\p{M}_$]*|[.*/%+^|&~=<>!-]+|\S/gu;
  for (const match of expression.matchAll(tokens)) {
    if (match[0] === token) return match.index + 1;
  }
  return 1;
}

type Report = (detail: string, token?: string) => never;

function validate(node: MathNode, symbols: Set<string>, report: Report): void {
  if (math.isFunctionNode(node)) {
    const callee: unknown = node.fn;
    if (!math.isSymbolNode(callee)) report('Only named functions are allowed.');
    if (!functions.has(callee.name))
      report(`Function "${callee.name}" is not allowed.`, callee.name);
    for (const arg of node.args) validate(arg, symbols, report);
    return;
  }

  if (math.isSymbolNode(node)) {
    const { name } = node;
    if (
      Object.hasOwn(disabled, name) ||
      name in Object.prototype ||
      functions.has(name)
    ) {
      report(`Symbol "${name}" is not allowed.`, name);
    }
    if (!constants.has(name)) symbols.add(name);
  } else if (math.isOperatorNode(node)) {
    if (!operators.has(node.fn))
      report(`Operator "${node.op}" is not allowed.`, node.op);
  } else if (
    !math.isConstantNode(node) &&
    !math.isParenthesisNode(node) &&
    !math.isRelationalNode(node)
  ) {
    report(
      `Syntax "${node.type}" is not allowed.`,
      syntaxTokens.get(node.type),
    );
  }

  node.forEach((child) => {
    validate(child, symbols, report);
  });
}

function isValue(value: unknown): value is ExpressionValue {
  return (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    math.isUnit(value)
  );
}

/** Parse, validate and compile source once, then bind diagnostics to the caller’s file. */
export function compileExpression(
  expression: string,
  file = '<expression>',
): CompiledExpression {
  const report: Report = (detail, token) => {
    const position = token ? tokenPosition(expression, token) : 1;
    throw new ExpressionError(file, expression, position, detail);
  };

  function wrapError(cause: unknown): never {
    if (cause instanceof ExpressionError) throw cause;
    const detail = cause instanceof Error ? cause.message : String(cause);
    const position =
      cause instanceof Error &&
      'char' in cause &&
      typeof cause.char === 'number'
        ? cause.char
        : 1;
    throw new ExpressionError(file, expression, position, detail, { cause });
  }

  function compile(): CachedExpression {
    try {
      const ast = parse(expression);
      const symbols = new Set<string>();
      validate(ast, symbols, report);
      const compiled = { code: ast.compile(), symbols: [...symbols], ast };
      cache.set(expression, compiled);
      return compiled;
    } catch (cause) {
      return wrapError(cause);
    }
  }

  const { code, symbols, ast } = cache.get(expression) ?? compile();
  return {
    symbols,
    signature(dependencies) {
      function render(node: MathNode): string {
        if (math.isParenthesisNode(node)) return render(node.content);
        if (math.isSymbolNode(node))
          return dependencies?.get(node.name) ?? node.name;
        const children: string[] = [];
        node.forEach((child) => children.push(render(child)));
        if (math.isOperatorNode(node)) {
          if (node.fn === 'add' || node.fn === 'multiply') children.sort();
          return JSON.stringify([node.fn, ...children]);
        }
        if (math.isFunctionNode(node)) return JSON.stringify(children);
        if (math.isRelationalNode(node))
          return JSON.stringify([node.conditionals, ...children]);
        return node.toString();
      }
      return render(ast);
    },
    evaluate(scope = {}) {
      const bindings = new Map<string, ExpressionValue>();
      for (const name of symbols) {
        const binding = Object.getOwnPropertyDescriptor(scope, name);
        if (binding) {
          const value: unknown = binding.value;
          if (!isValue(value))
            report(`Binding "${name}" must be a scalar or unit.`, name);
          bindings.set(name, value);
        } else if (name in math || !math.Unit.isValuelessUnit(name)) {
          report(`Undefined symbol "${name}".`, name);
        }
      }

      try {
        const result: unknown = code.evaluate(bindings);
        if (!isValue(result)) report('Expected a scalar or unit result.');
        return result;
      } catch (cause) {
        return wrapError(cause);
      }
    },
  };
}
