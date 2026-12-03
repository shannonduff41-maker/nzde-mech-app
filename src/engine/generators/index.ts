import { seedFrom } from '../random.ts';

import type { Difficulty } from '../../content/schema/question.ts';
import type {
  GridSketch,
  MarkResult,
  GridSketchMarker,
  ItemStep,
} from '../marking/types.ts';
import type { Rng } from '../random.ts';
import type {
  ItemInstance,
  RuntimeQuestionTemplate,
} from '../templates/instantiate.ts';
import type { ZodType } from 'zod';

/** Component and serialisable props accompanying a generated stem. */
export interface DiagramSpec {
  component: string;
  props: GridSketch;
}

/** Plain stem text and an optional diagram for a generated question. */
export interface GeneratorRender {
  stem: string;
  diagram?: DiagramSpec;
  answerControl?: DiagramSpec;
  solutionDiagram?: DiagramSpec;
  modelAnswer?: string;
}

/** Author contract for a seeded question with an independently computed answer. */
export interface Generator<P, A> {
  id: string;
  generate(rng: Rng, difficulty: Difficulty): P;
  solve(params: P): A;
  independentCheck(params: P): A;
  equal(a: A, b: A): boolean;
  render(params: P): GeneratorRender;
  mark(params: P, response: unknown): MarkResult;
  bindings?: (params: P) => Record<string, number | string>;
}

/** One generated or fixture question with its parameters bound. */
export interface GeneratedQuestion {
  answers(): { primary: unknown; independent: unknown; equal: boolean };
  render(): GeneratorRender;
  mark(response: unknown): MarkResult;
  bindings?: () => Record<string, number | string>;
}

/** Type-safe entry points shared by the loader, runtime and verification. */
export interface RegisteredGenerator {
  readonly id: string;
  sample(seed: number, difficulty: Difficulty): GeneratedQuestion;
  fromFixture(params: unknown): GeneratedQuestion;
}

/** Bind the generator's private parameter type to seeded and schema-checked entry points. */
export function defineGenerator<P, A>(
  generator: Generator<P, A>,
  params: ZodType<P>,
): RegisteredGenerator {
  const { id, bindings } = generator;
  function bind(p: P): GeneratedQuestion {
    return {
      answers() {
        const primary = generator.solve(p);
        const independent = generator.independentCheck(p);
        return {
          primary,
          independent,
          equal: generator.equal(primary, independent),
        };
      },
      render: () => generator.render(p),
      mark: (response) => generator.mark(p, response),
      ...(bindings && { bindings: () => bindings(p) }),
    };
  }
  return {
    id,
    sample: (seed, difficulty) =>
      bind(params.parse(generator.generate(seedFrom(id, seed), difficulty))),
    fromFixture: (input) => bind(params.parse(input)),
  };
}

/** Index a paper's generators and supply the marking engine's sketch delegate. */
export function createGeneratorRegistry(
  generators: Iterable<RegisteredGenerator>,
) {
  const byId = new Map<string, RegisteredGenerator>();
  for (const generator of generators) {
    if (byId.has(generator.id))
      throw new Error(`Duplicate generator ID "${generator.id}".`);
    byId.set(generator.id, generator);
  }

  const markGridSketch = (
    id: string,
    item: Pick<ItemInstance, 'seed' | 'difficulty'>,
    step: Pick<ItemStep, 'marks'>,
    raw: GridSketch,
  ) => {
    const result = byId.get(id)?.sample(item.seed, item.difficulty).mark(raw);
    if (
      !result ||
      !Number.isFinite(result.max) ||
      result.max <= 0 ||
      !Number.isFinite(result.awarded) ||
      result.awarded < 0 ||
      result.awarded > result.max
    )
      return undefined;
    const misconceptionId = result.steps.find(
      (grade) => grade.outcome === 'misconception',
    )?.misconceptionId;
    return {
      awarded: (result.awarded / result.max) * step.marks,
      feedback: result.steps.flatMap(({ feedback }) => feedback),
      ...(misconceptionId && { misconceptionId }),
    };
  };

  return {
    get: (id: string) => byId.get(id),
    markGridSketch: markGridSketch satisfies GridSketchMarker,
  };
}

export type GeneratorRegistry = ReturnType<typeof createGeneratorRegistry>;

/** Bind a template to its paper's generator after loading the registry. */
export function bindGenerator(
  template: RuntimeQuestionTemplate,
  registry: GeneratorRegistry,
): RuntimeQuestionTemplate {
  const { generator, context } = template;
  if (!generator || !context) return template;
  return {
    ...template,
    context: { ...context, generator: registry.get(generator) },
  };
}
