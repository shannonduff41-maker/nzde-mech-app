import { isDeepStrictEqual } from 'node:util';

import { z } from 'zod';

import type { GeneratedQuestion, RegisteredGenerator } from './index.ts';
import type { Difficulty } from '../../content/schema/question.ts';
import type { core } from 'zod';

type Json = core.util.JSONType;
const relativeTolerance = 1e-9;

export const GoldenCases = z
  .array(
    z.strictObject({
      params: z.record(z.string(), z.json()),
      expected: z.json(),
    }),
  )
  .min(3, 'Provide at least three hand-verified golden cases.');

const diagram = z.strictObject({
  component: z.string().trim().min(1),
  props: z.record(z.string(), z.json()),
});
const Rendered = z.strictObject({
  stem: z.string().trim().min(1),
  diagram: diagram.optional(),
  answerControl: diagram.optional(),
  solutionDiagram: diagram.optional(),
  modelAnswer: z.string().trim().min(1).optional(),
});

/** Find the first differing JSON value, with a relative limit of 1e-9 for finite numbers. */
export function firstDifference(
  expected: Json,
  actual: Json,
  path = '$',
): string | undefined {
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (
      Number.isFinite(expected) &&
      Number.isFinite(actual) &&
      (expected === actual ||
        Math.abs(expected - actual) <=
          relativeTolerance * Math.max(Math.abs(expected), Math.abs(actual)))
    )
      return undefined;
    return `${path}: expected ${String(expected)}, received ${String(actual)} (relative tolerance ${String(relativeTolerance)}).`;
  }
  if (expected === actual) return undefined;
  if (
    Array.isArray(expected) &&
    Array.isArray(actual) &&
    expected.length === actual.length
  ) {
    for (const [index, value] of expected.entries()) {
      const difference = firstDifference(
        value,
        actual[index] ?? null,
        `${path}[${String(index)}]`,
      );
      if (difference) return difference;
    }
    return undefined;
  }
  if (
    expected !== null &&
    actual !== null &&
    typeof expected === 'object' &&
    typeof actual === 'object' &&
    !Array.isArray(expected) &&
    !Array.isArray(actual)
  ) {
    for (const key of new Set([
      ...Object.keys(expected),
      ...Object.keys(actual),
    ])) {
      const field = `${path}.${key}`;
      const left = Object.hasOwn(expected, key) ? expected[key] : undefined;
      const right = Object.hasOwn(actual, key) ? actual[key] : undefined;
      if (left === undefined || right === undefined) {
        return `${field}: expected ${left === undefined ? '(missing)' : JSON.stringify(left)}, received ${right === undefined ? '(missing)' : JSON.stringify(right)}.`;
      }
      const difference = firstDifference(left, right, field);
      if (difference) return difference;
    }
    return undefined;
  }
  return `${path}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}.`;
}

function verify(question: GeneratedQuestion, golden?: Json) {
  const { primary, independent, equal } = question.answers();
  const answer = z.json().parse(primary);
  const checked = z.json().parse(independent);
  const difference = firstDifference(answer, checked);
  if (difference)
    throw new Error(`solve and independentCheck disagree at ${difference}`);
  if (!equal)
    throw new Error(
      `equal rejected solve ${JSON.stringify(primary)} and independentCheck ${JSON.stringify(independent)}.`,
    );
  if (golden !== undefined) {
    const mismatch = firstDifference(golden, answer);
    if (mismatch)
      throw new Error(`golden answer disagrees with solve at ${mismatch}`);
    const checkMismatch = firstDifference(golden, checked);
    if (checkMismatch)
      throw new Error(
        `golden answer disagrees with independentCheck at ${checkMismatch}`,
      );
  }
  const { awarded, max } = question.mark(primary);
  if (!Number.isFinite(max) || max <= 0 || awarded !== max) {
    throw new Error(
      `mark returned ${String(awarded)}/${String(max)} for the perfect answer ${JSON.stringify(primary)}.`,
    );
  }
  const render = question.render();
  const result = Rendered.safeParse(render);
  if (!result.success) {
    const messages = result.error.issues.map(
      ({ path, message }) => `${path.map(String).join('.')}: ${message}`,
    );
    throw new Error(`Invalid render. ${messages.join(' ')}`);
  }
  const decoded: unknown = JSON.parse(JSON.stringify(render));
  if (!isDeepStrictEqual(decoded, render))
    throw new Error('render changed after a JSON round trip.');
  return render;
}

function report(context: string, operation: () => void) {
  try {
    operation();
  } catch (error) {
    throw new Error(
      `${context}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

/** Check one seeded sample and replay its render from the same seed and difficulty. */
export function checkGenerated(
  gen: RegisteredGenerator,
  seed: number,
  difficulty: Difficulty,
): void {
  report(`${gen.id} seed ${String(seed)} (${difficulty})`, () => {
    const rendered = verify(gen.sample(seed, difficulty));
    if (!isDeepStrictEqual(gen.sample(seed, difficulty).render(), rendered))
      throw new Error('render changed when replaying the seed.');
  });
}

/** Compare a hand-verified generator fixture with both algorithms and the marker. */
export function checkGeneratorGolden(
  gen: RegisteredGenerator,
  fixture: z.infer<typeof GoldenCases>[number],
  index: number,
): void {
  report(`${gen.id} golden case ${String(index + 1)}`, () => {
    verify(gen.fromFixture(fixture.params), fixture.expected);
  });
}
