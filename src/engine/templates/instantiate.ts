import { compileTemplateText } from './text.ts';
import { parseQuantity } from '../../units/index.ts';
import { compileExpression } from '../expr.ts';
import { seedFrom } from '../random.ts';

import type { AnswerSpec, Constants, QuestionTemplate } from '../../content/schema/index.ts';
import type { Quantity } from '../../units/index.ts';
import type { CompiledExpression, ExpressionValue } from '../expr.ts';
import type { Rng } from '../random.ts';

type Field = readonly (string | number)[];
type Bindings = Record<string, Quantity | string>;
type Scope = Readonly<Record<string, ExpressionValue>>;

/** Catalogue metadata supplied with a loaded template. */
export interface TemplateContext {
  contentVersion: string;
  constants: Constants;
  file?: string;
}

/** A validated template, optionally associated with the catalogue that supplied it. */
export type RuntimeQuestionTemplate = QuestionTemplate & { context?: TemplateContext };

/** Numeric quantity, authored answers or IDs, match pairs, or no declarative answer. */
export type Expected = Quantity | string[] | [string, string][] | null;

/** The rendered, reproducible instance of an authored question. */
export interface ItemInstance {
  templateId: string;
  seed: number;
  contentVersion: string;
  params: Bindings;
  derived: Record<string, Quantity>;
  stemHtml: string;
  diagramProps?: Record<string, unknown>;
  steps: { id: string; promptHtml: string; marks: number; answerSpec: AnswerSpec; expected: Expected }[];
}

type ObserveNumeric = (index: number, expected: Quantity, scope: Scope) => void;
const maxTries = 200;
const identifier = /^[\p{L}_][\p{L}\p{N}\p{M}_]*$/u;

/** A template problem located at its authoring field. */
export class TemplateIssue extends Error {
  readonly field: Field;

  constructor(field: Field, message: string) {
    super(message);
    this.field = field;
  }
}

export function at<T>(field: Field, operation: () => T): T {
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

export const coherentValue = (q: Quantity) => (typeof q === 'number' ? q : q.value);
export const parseUnit = (unit: string) => parseQuantity(`1 ${unit}`);
export function equalDimensions(q: Quantity, target: Quantity): boolean {
  if (typeof q === 'number')
    return (
      typeof target === 'number' ||
      target.dimensions.every((power) => power === 0)
    );
  return typeof target === 'number'
    ? q.dimensions.every((power) => power === 0)
    : q.equalBase(target);
}


function finiteQuantity(value: ExpressionValue): Quantity {
  if (typeof value === 'boolean' || typeof value === 'string' || !Number.isFinite(coherentValue(value))) {
    throw new Error('Expected a finite numeric quantity.');
  }
  return value;
}

/** Check that the quantity has a finite value and the authored answer dimension. */
export function numericQuantity(value: ExpressionValue, target: Quantity, unit: string): Quantity {
  const q = finiteQuantity(value);
  if (!equalDimensions(q, target)) {
    throw new Error(
      `Dimension mismatch. Expected "${unit}", got "${typeof q === 'number' ? '1' : q.formatUnits()}".`,
    );
  }
  return q;
}

function expectedAnswer(answer: Exclude<AnswerSpec, {type: 'numeric' | 'notation'}>): Expected {
  switch (answer.type) {
    case 'choice': return answer.correct;
    case 'blank': return answer.accept;
    case 'order': return answer.items;
    case 'match': return answer.pairs;
    case 'hotspot': return answer.targets.map(({id}) => id);
    case 'grid-sketch':
    case 'self-marked': return null;
  }
  const exhaustive: never = answer;
  return exhaustive;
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


/** Compile and bind a template once for repeated instantiation with different seeds. */
export function prepareTemplate(
  template: RuntimeQuestionTemplate,
  context = template.context,
) {
  const constants = context?.constants ?? { values: {}, tables: {} };
  const contentVersion = context?.contentVersion ?? `revision:${String(template.revision)}`;
  const compile = (expression: string, field: Field) =>
    at(field, () => compileExpression(expression, context?.file ?? template.id));
  const evaluate = (expression: CompiledExpression, scope: Scope, field: Field) =>
    at(field, () => expression.evaluate(scope));
  const fixed: Bindings = {};
  const graph = new Set<string>();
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

    for (const [name, { value, unit }] of Object.entries(constants.values)) {
      fixed[name] = at(['params'], () => parseQuantity(`${String(value)} ${unit}`));
    }
    const sampleParams = Object.entries(template.params).map(([name, spec]) => {
      const field = ['params', name];
      nameAt(name, field);
      switch (spec.kind) {
        case 'range': {
          const quantity = at([...field, 'unit'], () => toQuantity(spec.unit));
          return (scope: Bindings, rng: Rng) => {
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
          return (scope: Bindings, rng: Rng) => {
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
              [name, key] satisfies [string, Quantity | string],
              ...columns.flatMap(
                ([column, unit]): [string, Quantity | string][] => {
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
                      at(field, () => parseQuantity(`${String(cell)} ${unit}`)),
                    ],
                  ];
                },
              ),
            ];
          });
          return (scope: Bindings, rng: Rng) => {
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
        graph.add(name);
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

  const constraints = template.constraints.map((expression, index) => ({
    expression, field: ['constraints', index], code: compile(expression, ['constraints', index]),
  }));
  const props = template.diagram && Object.entries(template.diagram.props).map(([name, expression]) => ({
    name, field: ['diagram', 'props', name], code: compile(expression, ['diagram', 'props', name]),
  }));
  const stem = at(['stem'], () => compileTemplateText(template.stem));
  const steps = template.steps.map((step, index) => {
    const promptField = ['steps', index, 'prompt'];
    const prompt = at(promptField, () => compileTemplateText(step.prompt));
    const { answer } = step;
    const field = ['steps', index, 'answer'];
    if (answer.type !== 'numeric' && answer.type !== 'notation') {
      return { step, prompt, promptField, expected: () => expectedAnswer(answer) };
    }
    const exprField = [...field, 'expr'];
    const code = compile(answer.expr, exprField);
    const target = at([...field, 'unit'], () => parseUnit(answer.unit));
    return {
      step, prompt, promptField,
      expected(scope: Scope, observe?: ObserveNumeric) {
        const value = at(exprField, () => numericQuantity(code.evaluate(scope), target, answer.unit));
        if (answer.nonZero && coherentValue(value) === 0)
          throw new TemplateIssue(exprField, 'Expected a non-zero answer.');
        observe?.(index, value, scope);
        return value;
      },
    };
  });
  return (seed: number, observe?: ObserveNumeric): ItemInstance => {
    const rng = seedFrom(template.id, seed);
    const rejected = new Set<string>();
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const params: Bindings = {};
      for (const bind of sampleParams) bind(params, rng);
      const scope: Record<string, ExpressionValue> = { ...fixed, ...params };
      const derived: ItemInstance['derived'] = {};
      for (const { name, field, code } of sorted) {
        const value = at(field, () => finiteQuantity(code.evaluate(scope)));
        derived[name] = value;
        scope[name] = value;
      }

      const failed = constraints.find(({ field, code }) => {
        const value = evaluate(code, scope, field);
        if (typeof value !== 'boolean')
          throw new TemplateIssue(field, 'Constraint must evaluate to a boolean.');
        return !value;
      });
      if (failed) {
        rejected.add(failed.expression);
        continue;
      }

      const textValues = { ...fixed, ...params, ...derived };
      const stemHtml = at(['stem'], () => stem(textValues));
      const diagramProps = props && Object.fromEntries(props.map(({name, field, code}) => {
        const value = at(field, () => {
          const result = code.evaluate(scope);
          if (typeof result === 'string' || typeof result === 'boolean') return result;
          const q = finiteQuantity(result);
          const amount = typeof q === 'number' ? q : q.toNumeric();
          return finiteQuantity(amount);
        });
        return [name, value];
      }));
      return {
        templateId: template.id, seed, contentVersion, params, derived, stemHtml,
        ...(diagramProps === undefined ? {} : { diagramProps }),
        steps: steps.map(({step, prompt, promptField, expected}) => {
          const value = expected(scope, observe);
          if (step.answer.type === 'numeric' || step.answer.type === 'notation') {
            // Only verified numeric steps can supply an earlier-step binding.
            if (value !== null && !Array.isArray(value)) scope[`$${step.id}`] = value;
          }
          return {
            id: step.id,
            marks: step.marks,
            promptHtml: at(promptField, () => prompt(textValues)),
            answerSpec: step.answer,
            expected: value,
          };
        }),
      };
    }
    throw new TemplateIssue(
      ['constraints'],
      `Constraints did not accept any sample in ${String(maxTries)} tries. Rejected by ${[...rejected].map((expr) => JSON.stringify(expr)).join(', ')}.`,
    );
  };
}

/** Instantiate an item using the template’s catalogue context and the supplied seed. */
export function instantiate(template: RuntimeQuestionTemplate, seed: number): ItemInstance {
  try {
    return prepareTemplate(template)(seed);
  } catch (error) {
    if (!(error instanceof TemplateIssue)) throw error;
    throw new TemplateIssue(error.field, `${template.id} seed ${String(seed)}: ${error.message}`);
  }
}
