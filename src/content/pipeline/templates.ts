import { compileExpression } from '../../engine/expr.ts';
import {
  at,
  coherentValue,
  equalDimensions,
  numericQuantity,
  parseUnit,
  prepareTemplate,
  TemplateIssue,
} from '../../engine/templates/instantiate.ts';
import { parseQuantity } from '../../units/index.ts';

import type { Field, Issue, Located } from './source.ts';
import type { ExpressionValue } from '../../engine/expr.ts';
import type { Quantity } from '../../units/index.ts';
import type { Constants, QuestionTemplate } from '../schema/index.ts';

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

/** Verify every seeded correct-answer chain, together with any seeds rendered in authored content. */
export function checkTemplate(
  { source, data: template }: Located<QuestionTemplate>,
  constants: Constants,
  contentVersion: string,
  issue: Issue,
  additionalSeeds: Iterable<number> = [],
): void {
  const file = `content/${source.path}`;
  const compile = (expression: string, field: Field) =>
    at(field, () => compileExpression(expression, file));
  let seed: number | undefined;
  try {
    const instantiate = prepareTemplate({
      ...template,
      context: { constants, contentVersion, file },
    });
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
        return (expected: Quantity, scope: Readonly<Scope>) => {
          const valueAt = (code: Compiled, field: Field) =>
            at(field, () =>
              coherentValue(
                numericQuantity(code.evaluate(scope), target, unit),
              ),
            );
          const primary = coherentValue(expected);
          const independent = valueAt(check, [...field, 'check']);
          if (
            Math.abs(primary - independent) >
            1e-9 * Math.max(Math.abs(primary), Math.abs(independent))
          ) {
            throw new TemplateIssue(
              [...field, 'check'],
              `expr and check disagree (SI values ${String(primary)} and ${String(independent)}, relative limit 1e-9).`,
            );
          }
          const displayed = (primary - offset) / scale;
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
            const value = valueAt(misconception.code, misconception.field);
            if (Math.abs(value - primary) <= tolerance * Math.abs(scale)) {
              throw new TemplateIssue(
                misconception.field,
                `Misconception "${misconception.id}" is within the correct answer tolerance.`,
              );
            }
          }
        };
      },
    );
    const seeds = new Set(additionalSeeds);
    for (let i = 1; i <= seedCount; i++) seeds.add(i);
    for (seed of seeds) {
      instantiate(seed, (index, value, scope) => checks[index]?.(value, scope));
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
