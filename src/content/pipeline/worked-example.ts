import { markItem } from '../../engine/marking/index.ts';
import { instantiate } from '../../engine/templates/instantiate.ts';
import { renderTemplateText } from '../../engine/templates/text.ts';
import { formatQuantity } from '../../units/index.ts';
import { readNumber } from '../../units/notation.ts';

import type { RuntimeQuestionTemplate } from '../../engine/templates/instantiate.ts';
import type { Quantity } from '../../units/index.ts';
import type { AnswerSpec } from '../schema/question.ts';

export interface PreparedWorkedExample {
  stemHtml: string;
  steps: {
    id: string;
    promptHtml: string;
    solutionHtml: string;
    answer?: string;
  }[];
  diagram?: { component: string; props: Record<string, unknown> };
}

function displayAnswer(
  expected: Quantity,
  spec: Extract<AnswerSpec, { type: 'numeric' | 'notation' }>,
) {
  const precision = { unit: spec.unit, sigFigs: spec.sigFigs ?? 3 };
  if (spec.type === 'notation' && spec.form !== 'prefix')
    return formatQuantity(expected, { ...precision, notation: spec.form });
  const fixed = formatQuantity(expected, precision);
  if (
    spec.type === 'numeric' &&
    spec.sigFigs !== undefined &&
    /^[-+]?\d*?[1-9]\d*0$/u.test(readNumber(fixed)?.mantissa ?? '')
  )
    return formatQuantity(expected, { ...precision, notation: 'engineering' });
  return fixed;
}

/** Resolve a fixed example with the same verified instance and units used for marking. */
export function prepareWorkedExample(
  template: RuntimeQuestionTemplate,
  seed: number,
): PreparedWorkedExample {
  const item = instantiate(template, seed, 'mathml');
  const values = { ...item.constants, ...item.params, ...item.derived };
  const steps = item.steps.map(
    ({ id, promptHtml, expected, answerSpec }, i) => ({
      id,
      promptHtml,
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
    ...(template.diagram && item.diagramProps
      ? {
          diagram: {
            component: template.diagram.component,
            props: item.diagramProps,
          },
        }
      : {}),
  };
}
