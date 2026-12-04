import { prepareCalculatorEntries } from './calculator-entries.ts';
import { prepareHintChecks } from './hints.ts';
import { getDiagramSchema } from '../../diagrams/diagram-props.ts';
import { compileExpression } from '../../engine/expr.ts';
import { firstDifference } from '../../engine/generators/accuracy.ts';
import {
  magnitude,
  matchesRounded,
  matchesValue,
  roundedValue,
} from '../../engine/marking/numeric-policy.ts';
import {
  at,
  coherentValue,
  equalDimensions,
  mapDiagramExpressions,
  numericQuantity,
  parseUnit,
  prepareTemplate,
  TemplateIssue,
} from '../../engine/templates/instantiate.ts';
import { prepareQuantityMagnitude } from '../../units/index.ts';

import type { Field, Issue, Located } from './source.ts';
import type { ExpressionValue } from '../../engine/expr.ts';
import type { GoldenCases } from '../../engine/generators/accuracy.ts';
import type { RegisteredGenerator } from '../../engine/generators/index.ts';
import type { Quantity } from '../../units/index.ts';
import type { Constants, QuestionTemplate } from '../schema/index.ts';
import type { z } from 'zod';

type Scope = Record<string, ExpressionValue>;
type Compiled = ReturnType<typeof compileExpression>;
const seedCount = 500;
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

function checkUsedParams(
  template: QuestionTemplate,
  compile: (expression: string, field: Field) => Compiled,
) {
  const entries = Object.entries(template.params);
  if (!entries.length) return;
  const references = new Set<string>();
  function text(source: string) {
    for (const match of source.matchAll(
      /\{\{\s*([\p{L}_][\p{L}\p{N}\p{M}_]*)/gu,
    )) {
      const name = match[1];
      if (name) references.add(name);
    }
  }
  function expression(source: string, field: Field) {
    text(source);
    for (const name of compile(source, field).symbols) references.add(name);
  }
  text(template.stem);
  if (template.table) {
    text(template.table.caption);
    template.table.columns.forEach(text);
    template.table.rows.forEach(({ label, cells }) => {
      text(label);
      cells.forEach((cell) => {
        if (typeof cell === 'string') text(cell);
      });
    });
  }
  template.steps.forEach((step, index) => {
    const field = ['steps', index];
    text(step.prompt);
    text(step.workedSolution);
    step.hint.forEach((hint) => {
      text(typeof hint === 'string' ? hint : hint.text);
    });
    step.calc?.forEach(({ keys, result }) => {
      text(keys);
      text(result);
    });
    if (step.answer.type === 'numeric' || step.answer.type === 'notation') {
      expression(step.answer.expr, [...field, 'answer', 'expr']);
      expression(step.answer.check, [...field, 'answer', 'check']);
    }
    if (step.answer.type === 'hotspot')
      step.answer.regions?.forEach(({ label }) => {
        text(label);
      });
    step.misconceptions.forEach(({ expr, feedback }, i) => {
      expression(expr, [...field, 'misconceptions', i, 'expr']);
      text(feedback);
    });
  });
  template.constraints.forEach((source, i) => {
    expression(source, ['constraints', i]);
  });
  mapDiagramExpressions(
    template.diagram?.props ?? {},
    ['diagram', 'props'],
    expression,
  );
  // Expanding only reachable intermediates keeps unused derived values from hiding dead params.
  for (const name of references) {
    const derived = template.derived[name];
    if (derived !== undefined) expression(derived, ['derived', name]);
  }
  for (const [name, spec] of entries)
    if (
      !references.has(name) &&
      !(
        spec.kind === 'table' &&
        [...references].some((symbol) => symbol.startsWith(`${name}_`))
      )
    )
      throw new TemplateIssue(
        ['params', name],
        'Unused parameter. Use it in the rendered question, marking or constraints.',
      );
}

/** Verify every seeded correct-answer chain, together with any seeds rendered in authored content. */
export function checkTemplate(
  { source, data: template }: Located<QuestionTemplate>,
  constants: Constants,
  contentVersion: string,
  issue: Issue,
  additionalSeeds: Iterable<number> = [],
  golden?: Located<z.infer<typeof GoldenCases>>,
  generator?: RegisteredGenerator,
  warn?: Issue,
): void {
  const file = `content/${source.path}`;
  const compile = (expression: string, field: Field) =>
    at(field, () => compileExpression(expression, file));
  let seed: number | undefined;
  try {
    const instantiate = prepareTemplate(
      {
        ...template,
        context: { constants, contentVersion, file, generator },
      },
      undefined,
      true,
    );
    const calculatorEntries = prepareCalculatorEntries(template, (field) => {
      warn?.(
        source,
        field,
        'Implicit multiplication immediately after division follows Casio priority. Group the denominator and write × explicitly.',
      );
    });
    const hints = prepareHintChecks(template);
    const graph = new Map(
      Object.entries(template.derived).map(([name, expression]) => [
        name,
        compile(expression, ['derived', name]),
      ]),
    );
    const checks = template.steps.map(
      ({ id, answer, misconceptions }, index) => {
        const field = ['steps', index, 'answer'];
        if (answer.type !== 'numeric' && answer.type !== 'notation') {
          if (misconceptions.length)
            throw new TemplateIssue(
              ['steps', index, 'misconceptions'],
              'Expression misconceptions require a numeric or notation answer.',
            );
          return undefined;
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
        const readMagnitude = at([...field, 'unit'], () =>
          prepareQuantityMagnitude(unit),
        );
        graph.set(`$${id}`, expr);
        return (expected: Quantity, scope: Readonly<Scope>) => {
          const quantityAt = (code: Compiled, field: Field) =>
            at(field, () =>
              numericQuantity(code.evaluate(scope), target, unit),
            );
          const primary = coherentValue(expected);
          const independent = coherentValue(
            quantityAt(check, [...field, 'check']),
          );
          if (
            Math.abs(primary - independent) >
            1e-9 * Math.max(Math.abs(primary), Math.abs(independent))
          ) {
            throw new TemplateIssue(
              [...field, 'check'],
              `expr and check disagree (SI values ${String(primary)} and ${String(independent)}, relative limit 1e-9).`,
            );
          }
          const displayed = at([...field, 'expr'], () =>
            readMagnitude(expected),
          );
          if (
            answer.type === 'numeric' &&
            answer.sigFigs !== undefined &&
            answer.tolerance.rel === 0
          ) {
            const halfLastPlace =
              5 *
              10 **
                ((displayed === 0
                  ? 0
                  : Math.floor(Math.log10(Math.abs(displayed)))) -
                  answer.sigFigs);
            if ((answer.tolerance.abs ?? 0) < halfLastPlace)
              throw new TemplateIssue(
                [...field, 'tolerance', 'abs'],
                `Absolute tolerance must be at least half a unit in the last requested figure (${String(halfLastPlace)}).`,
              );
          }
          for (const misconception of wrong) {
            const q = quantityAt(misconception.code, misconception.field);
            const value = at(misconception.field, () => readMagnitude(q));
            const precision = answer.sigFigs;
            const roundedWrong =
              precision === undefined
                ? undefined
                : roundedValue(value, precision);
            if (
              matchesValue(value, displayed, answer, template.difficulty) ||
              (precision !== undefined &&
                roundedWrong !== undefined &&
                (matchesValue(
                  roundedWrong,
                  displayed,
                  answer,
                  template.difficulty,
                ) ||
                  matchesRounded(roundedWrong, displayed, precision)))
            ) {
              throw new TemplateIssue(
                misconception.field,
                `Misconception "${misconception.id}" is within the correct answer tolerance.`,
              );
            }
          }
        };
      },
    );
    const diagram = template.diagram;
    const diagramSchema = diagram && getDiagramSchema(diagram.component);
    if (diagram && !diagramSchema)
      throw new TemplateIssue(
        ['diagram', 'component'],
        `Unknown diagram "${diagram.component}".`,
      );
    function verifyDiagram(props: unknown) {
      const result = diagramSchema?.safeParse(props);
      if (result && !result.success)
        throw new TemplateIssue(
          ['diagram', 'props'],
          result.error.issues[0]?.message ?? 'Invalid diagram props.',
        );
    }
    const seeds = new Set(additionalSeeds);
    for (let i = 1; i <= seedCount; i++) seeds.add(i);
    for (seed of seeds) {
      const item = instantiate(seed, (index, value, scope) =>
        checks[index]?.(value, scope),
      );
      verifyDiagram(item.diagramProps);
      calculatorEntries?.(item, true);
      hints?.sample(item);
    }
    seed = undefined;
    checkUsedParams(template, compile);
    if (golden) {
      for (const [caseIndex, fixture] of golden.data.entries()) {
        const prefix = `${template.id} golden case ${String(caseIndex + 1)}`;
        try {
          const item = instantiate.fromFixture(
            fixture.params,
            (index, value, scope) => checks[index]?.(value, scope),
          );
          calculatorEntries?.(item, true);
          hints?.sample(item);
          const { steps, diagramProps } = item;
          verifyDiagram(diagramProps);
          const expected = Object.fromEntries(
            steps.map(({ id, expected, answerSpec }) => [
              id,
              (answerSpec.type === 'numeric' ||
                answerSpec.type === 'notation') &&
              expected !== null &&
              !Array.isArray(expected)
                ? magnitude(expected, answerSpec.unit)
                : expected === null || Array.isArray(expected)
                  ? expected
                  : null,
            ]),
          );
          const mismatch = firstDifference(
            fixture.expected,
            expected,
            'expected',
          );
          if (mismatch)
            issue(
              golden.source,
              [caseIndex, 'expected'],
              `${prefix}: ${mismatch}`,
            );
        } catch (error) {
          if (!(error instanceof TemplateIssue)) throw error;
          issue(
            golden.source,
            [caseIndex],
            `${prefix} [${error.field.join('.')}]: ${error.message}`,
          );
        }
      }
    }
    hints?.verify();
  } catch (error) {
    if (!(error instanceof TemplateIssue)) throw error;
    issue(
      source,
      error.field,
      `${template.id}${seed === undefined ? '' : ` seed ${String(seed)}`}: ${error.message}`,
    );
  }
}
