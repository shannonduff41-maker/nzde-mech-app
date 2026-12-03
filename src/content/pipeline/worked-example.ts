import { prepareCalculatorEntries } from './calculator-entries.ts';
import { markItem } from '../../engine/marking/index.ts';
import { displayAnswer } from '../../engine/templates/answer-display.ts';
import { instantiate } from '../../engine/templates/instantiate.ts';
import { renderTemplateText } from '../../engine/templates/text.ts';

import type { RuntimeQuestionTemplate } from '../../engine/templates/instantiate.ts';
import type { CalculatorEntry } from '../schema/calculator.ts';

export interface PreparedWorkedExample {
  stemHtml: string;
  steps: {
    id: string;
    promptHtml: string;
    solutionHtml: string;
    answer?: string;
    calc?: CalculatorEntry[] | undefined;
  }[];
  diagram?: { component: string; props: Record<string, unknown> };
}

/** Resolve a fixed example with the same verified instance and units used for marking. */
export function prepareWorkedExample(
  template: RuntimeQuestionTemplate,
  seed: number,
): PreparedWorkedExample {
  const item = instantiate(template, seed, 'mathml');
  const values = { ...item.constants, ...item.params, ...item.derived };
  const calc = prepareCalculatorEntries(template)?.(item);
  const steps = item.steps.map(
    ({ id, promptHtml, expected, answerSpec }, i) => ({
      id,
      promptHtml,
      ...(calc?.[i] ? { calc: calc[i] } : {}),
      solutionHtml: renderTemplateText(
        template.steps[i]?.workedSolution ?? '',
        values,
        'mathml',
      ),
      ...((answerSpec.type === 'numeric' || answerSpec.type === 'notation') &&
      expected !== null &&
      !Array.isArray(expected)
        ? { answer: displayAnswer(expected, answerSpec) }
        : {}),
    }),
  );

  const answers = steps.flatMap(({ id, answer }) =>
    answer === undefined
      ? []
      : [{ stepId: id, raw: answer, usedHints: 0, revealed: false, ms: 0 }],
  );
  const result = markItem(item, answers);
  for (const answer of answers) {
    if (
      result.steps.find(({ stepId }) => stepId === answer.stepId)?.outcome !==
      'correct'
    )
      throw new Error(
        `${template.id} seed ${String(seed)}. The displayed answer for "${answer.stepId}" must receive full marks. Check the tolerance and display precision.`,
      );
  }

  return {
    stemHtml: item.stemHtml,
    steps,
    ...(item.generated?.diagram
      ? { diagram: item.generated.diagram }
      : template.diagram && item.diagramProps
        ? {
            diagram: {
              component: template.diagram.component,
              props: item.diagramProps,
            },
          }
        : {}),
  };
}
