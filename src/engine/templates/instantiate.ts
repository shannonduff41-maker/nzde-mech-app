import { compileTemplateLiteral, compileTemplateText } from './text.ts';
import { parseQuantity } from '../../units/index.ts';
import { compileExpression } from '../expr.ts';
import { rangeContains, seedFrom } from '../random.ts';

import type {
  AnswerSpec,
  Constants,
  Contexts,
  Difficulty,
  Misconceptions,
  QuestionTemplate,
  Step,
} from '../../content/schema/index.ts';
import type { Quantity } from '../../units/index.ts';
import type { ExpressionValue } from '../expr.ts';
import type {
  GeneratorRender,
  RegisteredGenerator,
} from '../generators/index.ts';
import type { Rng } from '../random.ts';
import type { MathOutput } from './text.ts';
import type { z } from 'zod';

type Field = readonly (string | number)[];
type Bindings = Record<string, Quantity | string>;
type Scope = Readonly<Record<string, ExpressionValue>>;

/** Transform expression leaves in a structured diagram prop, preserving its JSON shape. */
export function mapDiagramExpressions(
  value: z.infer<z.ZodJSONSchema>,
  field: Field,
  transform: (source: string, field: Field) => unknown,
): unknown {
  if (typeof value === 'string') return transform(value, field);
  if (Array.isArray(value))
    return value.map((entry, index) =>
      mapDiagramExpressions(entry, [...field, index], transform),
    );
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        mapDiagramExpressions(entry, [...field, key], transform),
      ]),
    );
  return value;
}

/** Catalogue metadata supplied with a loaded template. */
export interface TemplateContext {
  contentVersion: string;
  constants: Constants;
  misconceptions?: Misconceptions;
  file?: string;
  generator?: RegisteredGenerator | undefined;
}

/** A validated template, optionally associated with the catalogue that supplied it. */
export type RuntimeQuestionTemplate = QuestionTemplate & {
  context?: TemplateContext;
};

/** Numeric quantity, authored answers or IDs, match pairs, or no declarative answer. */
export type Expected = Quantity | string[] | [string, string][] | null;

/** The rendered, reproducible instance of an authored question. */
export interface ItemInstance {
  templateId: string;
  seed: number;
  contentVersion: string;
  difficulty: Difficulty;
  contexts?: z.infer<typeof Contexts>;
  constants: Readonly<Record<string, Quantity>>;
  misconceptionCatalogue: Misconceptions;
  params: Bindings;
  derived: Record<string, Quantity>;
  stemHtml: string;
  table?: QuestionTemplate['table'];
  diagramProps?: Record<string, unknown>;
  generated?: GeneratorRender;
  steps: {
    id: string;
    promptHtml: string;
    marks: number;
    answerSpec: AnswerSpec;
    expected: Expected;
    followThrough: Step['followThrough'];
    misconceptions: Step['misconceptions'];
    examRole?: Step['examRole'];
  }[];
}

type ObserveNumeric = (index: number, expected: Quantity, scope: Scope) => void;
const maxTries = 200;
const identifier = /^[\p{L}_][\p{L}\p{N}\p{M}_]*$/u;

/** A template problem located at its authoring field. */
export class TemplateIssue extends Error {
  readonly field: Field;

  constructor(field: Field, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TemplateIssue';
    this.field = field;
  }
}

/** Attach the authoring field to an instantiation or validation diagnostic. */
export function at<T>(field: Field, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    throw new TemplateIssue(
      field,
      error instanceof Error ? error.message : String(error),
      { cause: error },
    );
  }
}

/** Get the unrounded coherent SI value stored by a quantity. */
export const coherentValue = (q: Quantity) =>
  typeof q === 'number' ? q : q.value;
/** Parse a unit for dimension comparisons. */
export const parseUnit = (unit: string) => parseQuantity(`1 ${unit}`);
/** Compare dimensions, treating bare numbers as dimensionless. */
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
  if (
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    !Number.isFinite(coherentValue(value))
  ) {
    throw new Error('Expected a finite numeric quantity.');
  }
  return value;
}

/** Check that the quantity has a finite value and the authored answer dimension. */
export function numericQuantity(
  value: ExpressionValue,
  target: Quantity,
  unit: string,
): Quantity {
  const q = finiteQuantity(value);
  if (!equalDimensions(q, target)) {
    throw new Error(
      `Dimension mismatch. Expected "${unit}", got "${typeof q === 'number' ? '1' : q.formatUnits()}".`,
    );
  }
  return q;
}

function expectedAnswer(
  answer: Exclude<AnswerSpec, { type: 'numeric' | 'notation' }>,
): Expected {
  switch (answer.type) {
    case 'choice':
      return answer.correct;
    case 'blank':
      return answer.accept;
    case 'order':
      return answer.items;
    case 'match':
      return answer.pairs;
    case 'hotspot':
      return answer.targets.map(({ id }) => id);
    case 'grid-sketch':
    case 'self-marked':
      return null;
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
  mathOutput?: MathOutput,
  validateGivens = false,
) {
  const { context } = template;
  const constants = context?.constants ?? { values: {}, tables: {} };
  const contentVersion =
    context?.contentVersion ?? `revision:${String(template.revision)}`;
  const compile = (expression: string, field: Field) =>
    at(field, () =>
      compileExpression(expression, context?.file ?? template.id),
    );
  const fixed: Record<string, Quantity> = {};
  const misconceptionCatalogue = context?.misconceptions ?? {};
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
    fixed[name] = at(['params'], () =>
      parseQuantity(`${String(value)} ${unit}`),
    );
  }
  const parameterBindings = Object.entries(template.params).map(
    ([name, spec]) => {
      const field = ['params', name];
      nameAt(name, field);
      const invalid = () =>
        new TemplateIssue(
          field,
          `Golden parameter "${name}" is missing or outside its authored domain.`,
        );
      switch (spec.kind) {
        case 'range': {
          const quantity = at([...field, 'unit'], () => toQuantity(spec.unit));
          return {
            name,
            sample: (scope: Bindings, rng: Rng) => {
              scope[name] = at(field, () =>
                quantity(rng.range(spec.min, spec.max, spec.step)),
              );
            },
            golden: (scope: Bindings, input: unknown) => {
              if (
                typeof input !== 'number' ||
                !rangeContains(input, spec.min, spec.max, spec.step)
              )
                throw invalid();
              scope[name] = at(field, () => quantity(input));
            },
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
          return {
            name,
            sample: (scope: Bindings, rng: Rng) => {
              scope[name] = rng.choice(values);
            },
            golden: (scope: Bindings, input: unknown) => {
              const value =
                values[spec.values.findIndex((choice) => choice === input)];
              if (value === undefined) throw invalid();
              scope[name] = value;
            },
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
          const lookup = new Map<unknown, [string, Quantity | string][]>();
          const rows = table.rows.map((row) => {
            const key = Object.hasOwn(row, spec.keyColumn)
              ? row[spec.keyColumn]
              : undefined;
            if (key === undefined || lookup.has(key)) {
              throw new TemplateIssue(
                [...field, 'keyColumn'],
                `Table "${spec.table}" must have a unique "${spec.keyColumn}" key in each row.`,
              );
            }
            const bindings = [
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
            lookup.set(key, bindings);
            return bindings;
          });
          return {
            name,
            sample: (scope: Bindings, rng: Rng) => {
              Object.assign(scope, Object.fromEntries(rng.choice(rows)));
            },
            golden: (scope: Bindings, input: unknown) => {
              const bindings = lookup.get(input);
              if (!bindings) throw invalid();
              Object.assign(scope, Object.fromEntries(bindings));
            },
          };
        }
      }
    },
  );
  const derived = Object.entries(template.derived).map(([name, expression]) => {
    const field = ['derived', name];
    nameAt(name, field);
    const code = compile(expression, field);
    return { name, field, code };
  });
  // Topologically evaluate derived quantities, independent of JSON property order.
  const pending = new Set(derived);
  const remainingNames = new Set(derived.map(({ name }) => name));
  const sorted: typeof derived = [];
  while (pending.size) {
    const before = pending.size;
    for (const entry of pending) {
      if (entry.code.symbols.some((name) => remainingNames.has(name))) continue;
      sorted.push(entry);
      pending.delete(entry);
      remainingNames.delete(entry.name);
    }
    if (pending.size === before) {
      throw new TemplateIssue(
        ['derived'],
        `Cyclic derived expressions: ${[...pending].map(({ name }) => name).join(', ')}.`,
      );
    }
  }

  // Evaluate only the derived values needed by each constraint. An earlier
  // constraint can rule out inputs outside the domain of a later expression.
  const outstanding = new Set(sorted);
  const reverseOrder = [...sorted].reverse();
  const constraints = template.constraints.map((expression, index) => {
    const field = ['constraints', index];
    const code = compile(expression, field);
    const needed = new Set(code.symbols);
    for (const entry of reverseOrder) {
      if (needed.has(entry.name)) {
        for (const name of entry.code.symbols) needed.add(name);
      }
    }
    const prerequisites = sorted.filter(
      (entry) => needed.has(entry.name) && outstanding.delete(entry),
    );
    return { expression, field, code, prerequisites };
  });
  const remaining = [...outstanding];
  const diagramCodes = new Map<string, ReturnType<typeof compile>>();
  const props = template.diagram?.props;
  if (props)
    mapDiagramExpressions(props, ['diagram', 'props'], (expression, field) => {
      const key = JSON.stringify(field);
      diagramCodes.set(key, compile(expression, field));
    });
  const stem = at(['stem'], () =>
    compileTemplateText(template.stem, mathOutput),
  );
  const table = template.table;
  const tableLayout = table && {
    caption: at(['table', 'caption'], () =>
      compileTemplateLiteral(table.caption, 'plain'),
    ),
    columns: table.columns.map((label, index) =>
      at(['table', 'columns', index], () =>
        compileTemplateLiteral(label, 'plain'),
      ),
    ),
    rows: table.rows.map(({ label, cells }, index) => ({
      label: at(['table', 'rows', index, 'label'], () =>
        compileTemplateLiteral(label, 'plain'),
      ),
      cells: cells.map((cell, column) =>
        typeof cell === 'string'
          ? at(['table', 'rows', index, 'cells', column], () =>
              compileTemplateLiteral(cell, 'plain'),
            )
          : cell,
      ),
    })),
  };
  const steps = template.steps.map((step, index) => {
    const promptField = ['steps', index, 'prompt'];
    const prompt = at(promptField, () =>
      compileTemplateText(step.prompt, mathOutput),
    );
    const { answer } = step;
    const field = ['steps', index, 'answer'];
    const regions =
      answer.type === 'hotspot' &&
      answer.regions?.map(({ label }, i) =>
        at([...field, 'regions', i, 'label'], () =>
          compileTemplateLiteral(label, 'plain'),
        ),
      );
    if (answer.type !== 'numeric' && answer.type !== 'notation') {
      return {
        step,
        prompt,
        promptField,
        regions,
        expected: () => expectedAnswer(answer),
      };
    }
    const exprField = [...field, 'expr'];
    const code = compile(answer.expr, exprField);
    const target = at([...field, 'unit'], () => parseUnit(answer.unit));
    return {
      step,
      prompt,
      promptField,
      regions: undefined,
      expected: (
        scope: Record<string, ExpressionValue>,
        observe?: ObserveNumeric,
      ) => {
        const value = at(exprField, () =>
          numericQuantity(code.evaluate(scope), target, answer.unit),
        );
        if (answer.nonZero && coherentValue(value) === 0)
          throw new TemplateIssue(exprField, 'Expected a non-zero answer.');
        observe?.(index, value, scope);
        scope[`$${step.id}`] = value;
        return value;
      },
    };
  });
  function create(params: Bindings, observe?: ObserveNumeric) {
    const scope: Record<string, ExpressionValue> = { ...fixed, ...params };
    const derived: ItemInstance['derived'] = {};
    function derive(entries: typeof sorted) {
      for (const { name, field, code } of entries) {
        const value = at(field, () => finiteQuantity(code.evaluate(scope)));
        derived[name] = value;
        scope[name] = value;
      }
    }

    const failed = constraints.find(({ field, code, prerequisites }) => {
      derive(prerequisites);
      const value = at(field, () => code.evaluate(scope));
      if (typeof value !== 'boolean')
        throw new TemplateIssue(
          field,
          'Constraint must evaluate to a boolean.',
        );
      return !value;
    });
    if (failed) return { rejected: failed };
    derive(remaining);

    const textValues = { ...fixed, ...params, ...derived };
    const givens = validateGivens ? params : undefined;
    const stemHtml = at(['stem'], () => stem(textValues, givens));
    const renderedTable =
      tableLayout &&
      at(['table'], () => {
        const render = (text: typeof stem) => text(textValues, givens);
        return {
          caption: render(tableLayout.caption),
          columns: tableLayout.columns.map(render),
          rows: tableLayout.rows.map(({ label, cells }) => ({
            label: render(label),
            cells: cells.map((cell) =>
              typeof cell === 'function' ? render(cell) : cell,
            ),
          })),
        };
      });
    const diagramProps =
      props &&
      Object.fromEntries(
        Object.entries(props).map(([name, prop]) => [
          name,
          mapDiagramExpressions(prop, ['diagram', 'props', name], (_, field) =>
            at(field, () => {
              const code = diagramCodes.get(JSON.stringify(field));
              if (!code) throw new Error('Missing diagram expression.');
              const result = code.evaluate(scope);
              if (typeof result === 'string')
                return result.includes('{{')
                  ? compileTemplateLiteral(result, 'plain')(textValues, givens)
                  : result;
              if (typeof result === 'boolean') return result;
              const q = finiteQuantity(result);
              const amount = typeof q === 'number' ? q : q.toNumber();
              return finiteQuantity(amount);
            }),
          ),
        ]),
      );
    return {
      item: {
        templateId: template.id,
        contentVersion,
        difficulty: template.difficulty,
        ...(template.contexts === undefined
          ? {}
          : { contexts: template.contexts }),
        constants: fixed,
        misconceptionCatalogue,
        params,
        derived,
        stemHtml,
        ...(renderedTable && { table: renderedTable }),
        ...(diagramProps === undefined ? {} : { diagramProps }),
        steps: steps.map(({ step, prompt, promptField, regions, expected }) => {
          const value = expected(scope, observe);
          const answer = step.answer;
          const answerSpec =
            regions && answer.type === 'hotspot' && answer.regions
              ? {
                  ...answer,
                  regions: answer.regions.map(({ id, label }, i) => ({
                    id,
                    label: at(
                      ['steps', step.id, 'answer', 'regions', i, 'label'],
                      () => regions[i]?.(textValues, givens) ?? label,
                    ),
                  })),
                }
              : answer;
          return {
            id: step.id,
            marks: step.marks,
            promptHtml: at(promptField, () => prompt(textValues, givens)),
            answerSpec,
            expected: value,
            followThrough: step.followThrough,
            ...(step.examRole && { examRole: step.examRole }),
            misconceptions: step.misconceptions,
          };
        }),
      } satisfies Omit<ItemInstance, 'seed'>,
    };
  }

  function sample(seed: number, observe?: ObserveNumeric): ItemInstance {
    if (template.generator) {
      const generator = context?.generator;
      if (!generator || generator.id !== template.generator)
        throw new TemplateIssue(
          ['generator'],
          'Expected a registered generator with template bindings or rendering.',
        );
      const question = at(['generator'], () =>
        generator.sample(seed, template.difficulty),
      );
      return {
        ...fromFixture(question.bindings?.() ?? {}, observe),
        seed,
        generated: question.render(),
      };
    }
    const rng = seedFrom(template.id, seed);
    const rejected = new Set<string>();
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const params: Bindings = {};
      for (const bind of parameterBindings) bind.sample(params, rng);
      const result = create(params, observe);
      if (result.item) return { ...result.item, seed };
      rejected.add(result.rejected.expression);
    }
    throw new TemplateIssue(
      ['constraints'],
      `Constraints did not accept any sample in ${String(maxTries)} tries. Rejected by ${[...rejected].map((expr) => JSON.stringify(expr)).join(', ')}.`,
    );
  }

  function fromFixture(
    input: Readonly<Record<string, unknown>>,
    observe?: ObserveNumeric,
  ) {
    for (const name of Object.keys(input)) {
      if (!Object.hasOwn(template.params, name))
        throw new TemplateIssue(
          ['params', name],
          `Unknown golden parameter "${name}".`,
        );
    }
    const params: Bindings = {};
    for (const binding of parameterBindings) {
      const { name } = binding;
      binding.golden(
        params,
        Object.hasOwn(input, name) ? input[name] : undefined,
      );
    }
    const result = create(params, observe);
    if (result.item) return result.item;
    throw new TemplateIssue(
      result.rejected.field,
      `Golden parameters violate constraint "${result.rejected.expression}".`,
    );
  }

  return Object.assign(sample, { fromFixture });
}

/** Instantiate an item using the template’s catalogue context and the supplied seed. */
export function instantiate(
  template: RuntimeQuestionTemplate,
  seed: number,
  mathOutput?: MathOutput,
): ItemInstance {
  try {
    return prepareTemplate(template, mathOutput)(seed);
  } catch (error) {
    if (!(error instanceof TemplateIssue)) throw error;
    throw new TemplateIssue(
      error.field,
      `${template.id} seed ${String(seed)}: ${error.message}`,
      { cause: error },
    );
  }
}
