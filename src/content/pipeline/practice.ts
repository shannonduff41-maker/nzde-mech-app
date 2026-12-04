import { prepareCalculatorEntries } from './calculator-entries.ts';
import { displayAnswer } from '../../engine/templates/answer-display.ts';
import { instantiate } from '../../engine/templates/instantiate.ts';
import { renderTemplateText } from '../../engine/templates/text.ts';

import type {
  ItemInstance,
  RuntimeQuestionTemplate,
} from '../../engine/templates/instantiate.ts';
import type { PracticePresentation } from '../practice.ts';
import type { QuestionTemplate } from '../schema/question.ts';

function modelAnswer({
  answerSpec: answer,
  expected,
}: ItemInstance['steps'][number]) {
  switch (answer.type) {
    case 'numeric':
    case 'notation':
      return expected !== null && !Array.isArray(expected)
        ? displayAnswer(expected, answer)
        : '';
    case 'choice':
      return answer.options
        .filter(({ id }) => answer.correct.includes(id))
        .map(({ text }) => text)
        .join(', ');
    case 'order':
      return answer.items.join(' → ');
    case 'blank':
      return answer.accept.join(' / ');
    case 'match':
      return answer.pairs
        .map(([left, right]) => `${left} ↔ ${right}`)
        .join(', ');
    case 'hotspot':
      return answer.targets.map(({ label }) => label).join(', ');
    case 'self-marked':
      return answer.modelAnswer;
    case 'grid-sketch':
      return '';
  }
}

/** Render a seeded practice prompt, its authored hints and the worked solution as safe MathML. */
export function preparePractice(
  template: RuntimeQuestionTemplate,
  seed: number,
): PracticePresentation {
  return presentPractice(template, instantiate(template, seed, 'mathml'));
}

function presentHints(
  hints: QuestionTemplate['steps'][number]['hint'],
  render: (text: string) => string,
) {
  const last = hints.at(-1);
  return {
    hints: hints.filter((hint) => typeof hint === 'string').map(render),
    ...(last &&
      typeof last !== 'string' && { revealHintHtml: render(last.text) }),
  };
}

/** Render shared question feedback from an already instantiated item. */
export function presentPractice(
  template: RuntimeQuestionTemplate,
  item: ItemInstance,
): PracticePresentation {
  const values = { ...item.constants, ...item.params, ...item.derived };
  const render = (text: string) => renderTemplateText(text, values, 'mathml');
  const calc = prepareCalculatorEntries(template)?.(item);
  const { generated } = item;
  const diagram =
    generated?.diagram ??
    (template.diagram && item.diagramProps
      ? { component: template.diagram.component, props: item.diagramProps }
      : undefined);

  return {
    stemHtml: item.stemHtml,
    ...(item.table && { table: item.table }),
    steps: item.steps.map((step, index) => ({
      promptHtml: step.promptHtml,
      ...presentHints(template.steps[index]?.hint ?? [], render),
      solutionHtml: render(template.steps[index]?.workedSolution ?? ''),
      modelAnswer: generated?.modelAnswer ?? modelAnswer(step),
      ...(step.answerSpec.type === 'hotspot' && step.answerSpec.regions
        ? { regions: step.answerSpec.regions }
        : {}),
      ...(calc?.[index] ? { calc: calc[index] } : {}),
    })),
    ...(diagram && { diagram }),
    ...(generated?.answerControl && { answerControl: generated.answerControl }),
    ...(generated?.solutionDiagram && {
      solutionDiagram: generated.solutionDiagram,
    }),
  };
}
