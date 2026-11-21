import { describe, expect, it } from 'vitest';

import { compileExpression, quantity } from './expr';

describe('expression sandbox', () => {
  it.each([
    'import',
    'createUnit',
    'evaluate',
    'parse',
    'simplify',
    'random',
    'unknownFunction',
  ])('rejects the unavailable function %s, even when nested', (name) => {
    const expression = `sqrt(1 + ${name}(2))`;
    expect(() =>
      compileExpression(expression, 'templates/sample.json'),
    ).toThrow(
      expect.objectContaining({
        file: 'templates/sample.json',
        expression,
        position: 10,
        message: `templates/sample.json (character 10): Function "${name}" is not allowed.\nExpression: ${expression}`,
      }),
    );
  });

  it.each([
    'x = 2',
    'f(x) = x',
    '[1, 2]',
    '{x: 1}',
    'x.y',
    '1; 2',
    '1\n2',
    '1:3',
    '1 ? 2 : 3',
  ])(
    'rejects syntax outside the scalar expression grammar: %s',
    (expression) => {
      expect(() => compileExpression(expression)).toThrow('is not allowed');
    },
  );

  it('locates an unsupported operator or assignment inside an expression', () => {
    expect(() => compileExpression('1 + (x = 2)')).toThrow(
      expect.objectContaining({ position: 8 }),
    );
    expect(() => compileExpression('1 + (2 | 3)')).toThrow(
      expect.objectContaining({ position: 8 }),
    );
  });

  it('rejects indirect calls, unavailable operators and bare reserved names', () => {
    expect(() => compileExpression('F.to("N")')).toThrow(
      'Only named functions are allowed',
    );
    expect(() => compileExpression('1 | 2')).toThrow(
      'Operator "|" is not allowed',
    );
    expect(() => compileExpression('import')).toThrow(
      'Symbol "import" is not allowed',
    );
    expect(() => compileExpression('constructor')).toThrow(
      'Symbol "constructor" is not allowed',
    );
    expect(() => compileExpression('sqrt')).toThrow(
      'Symbol "sqrt" is not allowed',
    );
  });

  it('evaluates arithmetic, engineering functions and constraints', () => {
    expect(
      compileExpression('-(+2) + pow(3, 2) - sqrt(4) + abs(-3)').evaluate(),
    ).toBe(8);
    expect(
      compileExpression('round(max(log(e), log10(100), min(3, 2)))').evaluate(),
    ).toBe(2);
    expect(compileExpression('exp(0)').evaluate()).toBe(1);
    expect(
      compileExpression('sin(30 deg) + cos(60 deg) + tan(45 deg)').evaluate(),
    ).toBeCloseTo(2);
    expect(
      compileExpression('asin(1) + acos(0) + atan2(1, 0)').evaluate(),
    ).toBeCloseTo(1.5 * Math.PI);
    expect(
      compileExpression('1 < x <= 3 and not false').evaluate({ x: 2 }),
    ).toBe(true);
    expect(compileExpression('true or (false xor false)').evaluate()).toBe(
      true,
    );
    expect(compileExpression('$area / E').evaluate({ $area: 10, E: 5 })).toBe(
      2,
    );
    expect(compileExpression('material').evaluate({ material: 'steel' })).toBe(
      'steel',
    );
  });

  it('computes stress from kN and mm and converts the result to MPa', () => {
    const expression = compileExpression('F / (pi * (d/2)^2)');
    const result = expression.evaluate({
      F: quantity(18, 'kN'),
      d: quantity(12, 'mm'),
    });
    if (typeof result !== 'object')
      throw new Error('Expected a stress quantity');
    expect(result.toNumber('MPa')).toBeCloseTo(500 / Math.PI, 12);
    const withinLimit = compileExpression('sigma < 250 MPa');
    expect(withinLimit.evaluate({ sigma: result })).toBe(true);
    expect(withinLimit.evaluate({ sigma: quantity(251, 'MPa') })).toBe(false);
  });

  it.each(['18 kN to N', 'to(18 kN, "N")', 'to(unit(18, "kN"), N)'])(
    'supports unit construction and conversion: %s',
    (source) => {
      const result = compileExpression(source).evaluate();
      if (typeof result !== 'object')
        throw new Error('Expected a force quantity');
      expect(result.toNumber('N')).toBe(18_000);
    },
  );

  it('reports the parse position and caller file', () => {
    expect(() => compileExpression('2 + )', 'templates/input.json')).toThrow(
      expect.objectContaining({
        file: 'templates/input.json',
        expression: '2 + )',
        position: 5,
      }),
    );
  });

  it('reuses expressions across scopes and retains each caller’s diagnostics', () => {
    const first = compileExpression('2 + missing', 'first.json');
    const second = compileExpression('2 + missing', 'second.json');
    expect(first.evaluate({ missing: 3 })).toBe(5);
    expect(second.evaluate({ missing: 5 })).toBe(7);
    for (const [compiled, file] of [
      [first, 'first.json'],
      [second, 'second.json'],
    ] satisfies [typeof first, string][]) {
      expect(() => compiled.evaluate()).toThrow(
        expect.objectContaining({
          file,
          expression: '2 + missing',
          position: 5,
        }),
      );
    }
  });

  it('reports the missing identifier after strings and comments', () => {
    expect(() =>
      compileExpression('min("missing", missing)').evaluate(),
    ).toThrow(expect.objectContaining({ position: 16 }));
    expect(() =>
      compileExpression('( # missing\n missing)').evaluate(),
    ).toThrow(expect.objectContaining({ position: 14 }));
  });

  it('rejects inaccessible defaults, unsupported results and invalid dimensions', () => {
    expect(() => compileExpression('E').evaluate()).toThrow(
      'Undefined symbol "E"',
    );
    expect(() => compileExpression('sqrt(-1)').evaluate()).toThrow(
      'Expected a scalar or unit',
    );
    expect(() =>
      compileExpression('1 m + 1 s', 'dimensions.json').evaluate(),
    ).toThrow(
      expect.objectContaining({
        file: 'dimensions.json',
        expression: '1 m + 1 s',
        position: 1,
      }),
    );
    expect(() => compileExpression('null').evaluate()).toThrow();
  });

  it('uses own scalar or unit bindings and preserves mathematical constants', () => {
    class Scope {
      [key: string]: number;

      get inherited() {
        return 1;
      }
    }
    expect(() => compileExpression('inherited').evaluate(new Scope())).toThrow(
      'Undefined symbol "inherited"',
    );
    expect(() => {
      // @ts-expect-error Simulate an invalid binding crossing the TypeScript boundary.
      compileExpression('weight').evaluate({ weight: () => 4 });
    }).toThrow('Binding "weight" must be a scalar or unit');
    expect(compileExpression('pi').evaluate({ pi: 2 })).toBe(Math.PI);
    expect(compileExpression('sqrt(4)').evaluate({ sqrt: 10 })).toBe(2);
  });
});
