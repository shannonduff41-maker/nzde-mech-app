import { compileExpression } from '../../engine/expr.ts';
import { seedFrom } from '../../engine/random.ts';
import { parseQuantity } from '../../units/index.ts';

import type { Field, Issue, Located } from './source.ts';
import type { ExpressionValue } from '../../engine/expr.ts';
import type { Rng } from '../../engine/random.ts';
import type { Quantity } from '../../units/index.ts';
import type { Constants, QuestionTemplate } from '../schema/index.ts';

type Scope = Record<string, ExpressionValue>;
type Compiled = ReturnType<typeof compileExpression>;
const seedCount = 500;
const attempts = 200;
const identifier = /^[\p{L}_][\p{L}\p{N}\p{M}_]*$/u;

class TemplateIssue extends Error {
  readonly field: Field;

  constructor(field: Field, message: string) {
    super(message);
    this.field = field;
  }
}

function at<T>(field: Field, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof TemplateIssue) throw error;
    throw new TemplateIssue(
      field,
      error instanceof Error ? error.message : String(error),
    );
  }
}

const coherentValue = (q: Quantity) => (typeof q === 'number' ? q : q.value);
const parseUnit = (unit: string) => parseQuantity(`1 ${unit}`);
function equalDimensions(q: Quantity, target: Quantity): boolean {
  if (typeof q === 'number')
    return (
      typeof target === 'number' ||
      target.dimensions.every((power) => power === 0)
    );
  return typeof target === 'number'
    ? q.dimensions.every((power) => power === 0)
    : q.equalBase(target);
}

function numeric(value: ExpressionValue, target: Quantity, unit: string) {
  if (
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    !Number.isFinite(coherentValue(value))
  ) {
    throw new Error('Expected a finite numeric quantity.');
  }
  if (!equalDimensions(value, target)) {
    throw new Error(
      `Dimension mismatch. Expected "${unit}", got "${typeof value === 'number' ? '1' : value.formatUnits()}".`,
    );
  }
  return { quantity: value, value: coherentValue(value) };
}

function dependencies(
  expr: Compiled,
  graph: ReadonlyMap<string, Compiled>,
): Set<string> {
  const result = new Set<string>();
  function visit(expression: Compiled) {
    for (const name of expression.symbols) {
      const dependency = graph.get(name);
      if (dependency && !result.has(name)) {
        result.add(name);
        visit(dependency);
      }
    }
  }
  visit(expr);
  return result;
}

function signature(
  expr: Compiled,
  graph: ReadonlyMap<string, Compiled>,
): string {
  const bindings = new Map<string, string>();
  for (const name of expr.symbols) {
    const dependency = graph.get(name);
    if (dependency) bindings.set(name, signature(dependency, graph));
  }
  return expr.signature(bindings);
}

function toQuantity(unit?: string) {
  const cached = new Map<number, Quantity>();
  if (unit !== undefined) parseUnit(unit);
  return (value: number) => {
    if (unit === undefined) return value;
    const previous = cached.get(value);
    if (previous !== undefined) return previous;
    const quantity = parseQuantity(`${String(value)} ${unit}`);
    if (cached.size < 512) cached.set(value, quantity);
    return quantity;
  };
}

/** Verify every seeded correct-answer chain, together with any seeds rendered in authored content. */
export function checkTemplate(
  { source, data: template }: Located<QuestionTemplate>,
  constants: Constants,
  issue: Issue,
  additionalSeeds: Iterable<number> = [],
): void {
  const compile = (expression: string, field: Field) =>
    at(field, () => compileExpression(expression, `content/${source.path}`));
  const evaluate = (expression: Compiled, scope: Scope, field: Field) =>
    at(field, () => expression.evaluate(scope));
  const fixed: Scope = {};
  const graph = new Map<string, Compiled>();
  const names = new Set(Object.keys(constants.values));
  function nameAt(name: string, field: Field) {
    if (
      !identifier.test(name) ||
      name in Object.prototype ||
      ['pi', 'e', 'true', 'false'].includes(name) ||
      names.has(name)
    ) {
      throw new TemplateIssue(
        field,
        `Invalid or already bound expression name "${name}".`,
      );
    }
    names.add(name);
  }

  let seed: number | undefined;
  try {
    for (const [name, { value, unit }] of Object.entries(constants.values)) {
      fixed[name] = parseQuantity(`${String(value)} ${unit}`);
    }
    const params = Object.entries(template.params).map(([name, spec]) => {
      const field = ['params', name];
      nameAt(name, field);
      switch (spec.kind) {
        case 'range': {
          const quantity = at([...field, 'unit'], () => toQuantity(spec.unit));
          return (scope: Scope, rng: Rng) => {
            scope[name] = at(field, () =>
              quantity(rng.range(spec.min, spec.max, spec.step)),
            );
          };
        }
        case 'choice': {
          const quantity = at([...field, 'unit'], () => toQuantity(spec.unit));
          const values = spec.values.map((value, index) =>
            at([...field, 'values', index], () => {
              if (typeof value === 'number') return quantity(value);
              if (spec.unit !== undefined)
                throw new Error('A text choice cannot have a unit.');
              return value;
            }),
          );
          return (scope: Scope, rng: Rng) => {
            scope[name] = rng.choice(values);
          };
        }
        case 'table': {
          const table = Object.hasOwn(constants.tables, spec.table)
            ? constants.tables[spec.table]
            : undefined;
          if (!table)
            throw new TemplateIssue(
              [...field, 'table'],
              `Unknown constant table "${spec.table}".`,
            );
          const columns = Object.entries(table.units);
          for (const [column] of columns)
            if (column !== spec.keyColumn) nameAt(`${name}_${column}`, field);
          const keys = new Set<string | number>();
          const rows = table.rows.map((row) => {
            const key = Object.hasOwn(row, spec.keyColumn)
              ? row[spec.keyColumn]
              : undefined;
            if (key === undefined || keys.has(key)) {
              throw new TemplateIssue(
                [...field, 'keyColumn'],
                `Table "${spec.table}" must have a unique "${spec.keyColumn}" key in each row.`,
              );
            }
            keys.add(key);
            return [
              [name, key] satisfies [string, ExpressionValue],
              ...columns.flatMap(
                ([column, unit]): [string, ExpressionValue][] => {
                  if (column === spec.keyColumn) return [];
                  const cell = row[column];
                  if (typeof cell !== 'number')
                    throw new TemplateIssue(
                      field,
                      `Table "${spec.table}" needs a numeric "${column}" column.`,
                    );
                  return [
                    [
                      `${name}_${column}`,
                      parseQuantity(`${String(cell)} ${unit}`),
                    ],
                  ];
                },
              ),
            ];
          });
          return (scope: Scope, rng: Rng) => {
            Object.assign(scope, Object.fromEntries(rng.choice(rows)));
          };
        }
      }
    });
    const derived = Object.entries(template.derived).map(
      ([name, expression]) => {
        const field = ['derived', name];
        nameAt(name, field);
        const code = compile(expression, field);
        graph.set(name, code);
        return { name, field, code };
      },
    );
    // Topologically evaluate derived quantities, independent of JSON property order.
    const pending = new Set(derived);
    const sorted: typeof derived = [];
    while (pending.size) {
      const before = pending.size;
      for (const entry of pending) {
        if (
          entry.code.symbols.some(
            (name) =>
              graph.has(name) && !sorted.some((other) => other.name === name),
          )
        )
          continue;
        sorted.push(entry);
        pending.delete(entry);
      }
      if (pending.size === before) {
        throw new TemplateIssue(
          ['derived'],
          `Cyclic derived expressions: ${[...pending].map(({ name }) => name).join(', ')}.`,
        );
      }
    }
    const constraints = template.constraints.map((expression, index) =>
      compile(expression, ['constraints', index]),
    );
    const props = Object.entries(template.diagram?.props ?? {}).map(
      ([name, expression]) => ({
        field: ['diagram', 'props', name],
        code: compile(expression, ['diagram', 'props', name]),
      }),
    );

    const steps = template.steps.flatMap(
      ({ id, answer, misconceptions }, index) => {
        const field = ['steps', index, 'answer'];
        if (answer.type !== 'numeric' && answer.type !== 'notation') {
          if (misconceptions.length)
            throw new TemplateIssue(
              ['steps', index, 'misconceptions'],
              'Expression misconceptions require a numeric or notation answer.',
            );
          return [];
        }
        const expr = compile(answer.expr, [...field, 'expr']);
        const check = compile(answer.check, [...field, 'check']);
        const shared = [...dependencies(check, graph)].find((name) =>
          dependencies(expr, graph).has(name),
        );
        if (
          shared ||
          check.symbols.some((name) => name.startsWith('$')) ||
          signature(expr, graph) === signature(check, graph)
        ) {
          throw new TemplateIssue(
            [...field, 'check'],
            `Independent check must use a different route without shared derived values or step answers${shared ? ` (shared "${shared}")` : ''}.`,
          );
        }
        const unit = answer.unit;
        const target = at([...field, 'unit'], () => parseUnit(unit));
        const offset = at([...field, 'unit'], () =>
          coherentValue(parseQuantity(`0 ${unit}`)),
        );
        const scale = coherentValue(target) - offset;
        if (answer.type === 'numeric') {
          answer.acceptUnits?.forEach((accepted, i) => {
            at([...field, 'acceptUnits', i], () => {
              if (!equalDimensions(parseUnit(accepted), target))
                throw new Error(
                  `Dimension mismatch for accepted unit "${accepted}". Expected "${unit}".`,
                );
            });
          });
        }

        const wrong = misconceptions.map(({ id, expr }, i) => {
          const field = ['steps', index, 'misconceptions', i, 'expr'];
          return { id, field, code: compile(expr, field) };
        });
        graph.set(`$${id}`, expr);
        return [
          {
            id,
            answer,
            field,
            unit,
            target,
            offset,
            scale,
            expr,
            check,
            wrong,
          },
        ];
      },
    );

    const seeds = new Set(additionalSeeds);
    for (let i = 1; i <= seedCount; i++) seeds.add(i);
    for (seed of seeds) {
      const rng = seedFrom(template.id, seed);
      let accepted: Scope | undefined;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const scope = { ...fixed };
        for (const bind of params) bind(scope, rng);
        for (const { name, field, code } of sorted)
          scope[name] = evaluate(code, scope, field);
        const passes = constraints.every((code, index) => {
          const field = ['constraints', index];
          const value = evaluate(code, scope, field);
          if (typeof value !== 'boolean')
            throw new TemplateIssue(
              field,
              'Constraint must evaluate to a boolean.',
            );
          return value;
        });
        if (passes) {
          accepted = scope;
          break;
        }
      }
      if (!accepted)
        throw new TemplateIssue(
          ['constraints'],
          'Constraints did not accept any sample in 200 attempts.',
        );

      for (const { field, code } of props) evaluate(code, accepted, field);
      for (const step of steps) {
        const {
          id,
          answer,
          field,
          unit,
          target,
          offset,
          scale,
          expr,
          check,
          wrong,
        } = step;
        const valueAt = (code: Compiled, field: Field) =>
          at(field, () => numeric(code.evaluate(accepted), target, unit));
        const primary = valueAt(expr, [...field, 'expr']);
        const independent = valueAt(check, [...field, 'check']);
        if (answer.nonZero && primary.value === 0)
          throw new TemplateIssue(
            [...field, 'expr'],
            'Expected a non-zero answer.',
          );
        if (
          Math.abs(primary.value - independent.value) >
          1e-9 * Math.max(Math.abs(primary.value), Math.abs(independent.value))
        ) {
          throw new TemplateIssue(
            [...field, 'check'],
            `expr and check disagree (SI values ${String(primary.value)} and ${String(independent.value)}, relative limit 1e-9).`,
          );
        }
        const displayed = (primary.value - offset) / scale;
        const tolerance =
          answer.type === 'numeric'
            ? Math.max(
                Math.abs(displayed) * answer.tolerance.rel,
                answer.tolerance.abs ?? 0,
              )
            : displayed === 0
              ? 0
              : 0.5 *
                10 **
                  (Math.floor(Math.log10(Math.abs(displayed))) +
                    1 -
                    answer.sigFigs);
        for (const misconception of wrong) {
          const value = valueAt(misconception.code, misconception.field).value;
          if (Math.abs(value - primary.value) <= tolerance * Math.abs(scale)) {
            throw new TemplateIssue(
              misconception.field,
              `Misconception "${misconception.id}" is within the correct answer tolerance.`,
            );
          }
        }
        accepted[`$${id}`] = primary.quantity;
      }
    }
  } catch (error) {
    if (!(error instanceof TemplateIssue)) throw error;
    issue(
      source,
      error.field,
      `${template.id}${seed === undefined ? '' : ` seed ${String(seed)}`}: ${error.message}`,
    );
  }
}
