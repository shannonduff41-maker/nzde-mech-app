import type { Response, StepGrade } from './types.ts';
import type { AnswerSpec, Misconceptions } from '../../content/schema/index.ts';

type SelectionAnswer = Exclude<
  AnswerSpec,
  { type: 'numeric' | 'notation' | 'grid-sketch' }
>;

export function wrong(feedback: string): StepGrade {
  return { awarded: 0, outcome: 'wrong', feedback: [feedback] };
}

export function scored(
  awarded: number,
  max: number,
  feedback: string[],
): StepGrade {
  return {
    awarded,
    outcome: awarded === max ? 'correct' : awarded > 0 ? 'partial' : 'wrong',
    feedback,
  };
}

function detectedMistake(
  id: string,
  catalogue: Misconceptions,
): StepGrade | undefined {
  return Object.hasOwn(catalogue, id)
    ? {
        awarded: 0,
        outcome: 'misconception',
        misconceptionId: id,
        feedback: [catalogue[id]?.description ?? 'Check your answer.'],
      }
    : undefined;
}

function selection(raw: Exclude<Response['raw'], null>) {
  return typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : [];
}

function unique(values: readonly unknown[]) {
  return new Set(values).size === values.length;
}

export function normaliseBlank(
  raw: string,
  rules: Readonly<Extract<AnswerSpec, { type: 'blank' }>['normalise']>,
) {
  let text = raw;
  if (rules.includes('case')) text = text.toLowerCase();
  if (rules.includes('hyphen')) text = text.replace(/\s*[-‐‑]\s*/gu, ' ');
  if (rules.includes('whitespace')) text = text.trim().replace(/\s+/gu, ' ');
  if (rules.includes('plural')) {
    // Common regular English plurals. Author irregular forms as accepted variants.
    text = text
      .replace(/\b(\p{L}{2,})ies\b/gu, '$1y')
      .replace(/\b(\p{L}{2,})IES\b/gu, '$1Y')
      .replace(/\b(\p{L}+(?:ch|sh|ss|x|z))es\b/giu, '$1')
      .replace(/\b(\p{L}{2,}(?<![siau]))s\b/giu, '$1');
  }
  return text;
}

function lcs(expected: readonly string[], submitted: readonly string[]) {
  let row = expected.map(() => 0);
  for (const item of submitted) {
    let left = 0;
    row = row.map((above, index, previous) => {
      left =
        item === expected[index]
          ? (previous[index - 1] ?? 0) + 1
          : Math.max(above, left);
      return left;
    });
  }
  return row.at(-1) ?? 0;
}

export function markObjective(
  answer: SelectionAnswer,
  raw: Exclude<Response['raw'], null>,
  max: number,
  catalogue: Misconceptions,
): StepGrade {
  switch (answer.type) {
    case 'choice': {
      const picked = selection(raw);
      if (!unique(picked) || (!answer.multiple && picked.length !== 1))
        return wrong(
          answer.multiple ? 'Select each option once.' : 'Select one option.',
        );
      const correct = new Set(answer.correct);
      if (
        picked.length === correct.size &&
        picked.every((id) => correct.has(id))
      )
        return scored(max, max, ['Correct selection.']);
      const distractor = answer.options.find(
        ({ id, misconception }) =>
          picked.includes(id) &&
          misconception !== undefined &&
          Object.hasOwn(catalogue, misconception),
      );
      const misconceptionId = distractor?.misconception;
      const entry =
        misconceptionId === undefined ? undefined : catalogue[misconceptionId];
      const misread = answer.options.some(
        ({ id, misread }) => misread && picked.includes(id),
      );
      if (misread)
        return {
          ...wrong('Check what the question asks you to select.'),
          deductions: [{ cause: 'misread', marks: max }],
        };
      return entry && misconceptionId !== undefined
        ? {
            awarded: 0,
            outcome: 'misconception',
            misconceptionId,
            feedback: [entry.description],
          }
        : wrong('Check your selection.');
    }
    case 'blank': {
      if (typeof raw !== 'string') return wrong('Enter your answer as text.');
      const value = normaliseBlank(raw, answer.normalise);
      const correct = answer.accept.some(
        (text) => normaliseBlank(text, answer.normalise) === value,
      );
      if (correct) return scored(max, max, ['Correct answer.']);
      if (
        answer.mistake &&
        normaliseBlank(answer.mistake.text, answer.normalise) === value
      ) {
        const mistake = detectedMistake(answer.mistake.id, catalogue);
        if (mistake) return mistake;
      }
      return wrong('Check the term or wording.');
    }
    case 'order': {
      if (!Array.isArray(raw))
        return wrong('Use each listed item at most once.');
      const supplied =
        answer.scoring === 'position' ? raw.filter(Boolean) : raw;
      if (
        !unique(supplied) ||
        !supplied.every((item) => answer.items.includes(item))
      )
        return wrong('Use each listed item at most once.');
      if (answer.scoring === 'position') {
        let count = 0;
        const feedback = answer.items.map((item, index) => {
          const correct = raw[index] === item;
          if (correct) count++;
          const result = correct
            ? 'correct'
            : raw[index]
              ? 'check placement'
              : 'unanswered';
          return `Field ${String(index + 1)} · ${result}.`;
        });
        return scored(max * (count / answer.items.length), max, feedback);
      }
      const correct =
        raw.length === answer.items.length &&
        answer.items.every((item, i) => raw[i] === item);
      if (correct) return scored(max, max, ['Correct order.']);
      if (answer.scoring === 'exact')
        return wrong('Check the order of the items.');
      const count = lcs(answer.items, raw);
      return scored(max * (count / answer.items.length), max, [
        `${String(count)} of ${String(answer.items.length)} items in the correct relative order.`,
      ]);
    }
    case 'match': {
      if (typeof raw !== 'object' || Array.isArray(raw))
        return wrong('Submit one match per label.');
      const entries = new Map<string, unknown>(Object.entries(raw));
      const left = new Set(answer.pairs.map(([key]) => key));
      const right = new Set(answer.pairs.map(([, value]) => value));
      const values = [...entries.values()];
      if (
        !unique(values) ||
        values.some(
          (value) => typeof value !== 'string' || !right.has(value),
        ) ||
        [...entries.keys()].some((key) => !left.has(key))
      )
        return wrong(
          'Use the listed labels and match each label at most once.',
        );
      if (entries.size === 0)
        return {
          awarded: 0,
          outcome: 'blank',
          feedback: ['No matches submitted.'],
        };
      const count = answer.pairs.filter(
        ([key, value]) => entries.get(key) === value,
      ).length;
      const grade = scored(max * (count / answer.pairs.length), max, [
        `${String(count)} of ${String(answer.pairs.length)} pairs matched correctly.`,
      ]);
      const wrongPair = answer.mistake;
      if (wrongPair && entries.get(wrongPair.left) === wrongPair.right) {
        const mistake = detectedMistake(wrongPair.id, catalogue);
        if (mistake)
          return count
            ? {
                ...grade,
                misconceptionId: wrongPair.id,
                feedback: [...grade.feedback, ...mistake.feedback],
              }
            : mistake;
      }
      return grade;
    }
    case 'hotspot': {
      const picked = selection(raw);
      const targets = new Set(answer.targets.map(({ id }) => id));
      return unique(picked) &&
        picked.length === targets.size &&
        picked.every((id) => targets.has(id))
        ? scored(max, max, ['Correct regions selected.'])
        : wrong(
            answer.regions
              ? 'Check the selected text.'
              : 'Check the selected diagram regions.',
          );
    }
    case 'self-marked': {
      const points = new Map(
        answer.keyPoints.map(({ marks }, i) => [String(i), marks]),
      );
      const ticks =
        answer.writing && typeof raw === 'object' && !Array.isArray(raw)
          ? raw.comparing === true &&
            typeof raw.draft === 'string' &&
            raw.draft.trim()
            ? raw.ticks
            : null
          : raw;
      if (
        !Array.isArray(ticks) ||
        !unique(ticks) ||
        ticks.some((id) => typeof id !== 'string' || !points.has(id))
      )
        return wrong('Tick each key point that your answer covers.');
      const awarded =
        answer.rubric?.kind === 'descriptive'
          ? Math.min(ticks.length, answer.rubric.count) *
            answer.rubric.marksPerPoint
          : ticks.length === points.size
            ? max
            : ticks.reduce<number>(
                (total, id) =>
                  total + (typeof id === 'string' ? (points.get(id) ?? 0) : 0),
                0,
              );
      return {
        awarded,
        outcome: 'self-marked',
        feedback: [
          `${String(ticks.length)} of ${String(points.size)} key points ticked.`,
        ],
      };
    }
  }
  const exhaustive: never = answer;
  return exhaustive;
}
