import { seedFrom } from '../random.ts';

import type { ChoiceGroup, ExamBlueprint } from '../../content/schema/exam.ts';
import type { Module } from '../../content/schema/lesson.ts';

type ItemRef = { template: string; seed: number };

export type FixedMock = { sections: { id: string; items: ItemRef[] }[] };
export type PlannedItem = ItemRef & {
  marks: number;
  difficulty?: Module['checkpoint']['items'][number]['difficulty'] | undefined;
};
export type PlannedSection = {
  id: string;
  title: string;
  marks: number;
  compulsory: boolean;
  outcomes: string[];
  items: PlannedItem[];
};

/** Resolve a fixed mock or match each blueprint slot to a different seeded template. */
export function assembleExam(
  blueprint: ExamBlueprint,
  seed: number,
  fixed?: FixedMock,
): PlannedSection[] {
  const slots = blueprint.sections.flatMap(({ parts }) => parts);
  const stream = seedFrom(blueprint.paper, seed);
  const fixedSections =
    fixed &&
    new Map(fixed.sections.map((section) => [section.id, section.items]));
  if (
    fixed &&
    fixedSections &&
    (fixed.sections.length !== blueprint.sections.length ||
      fixedSections.size !== blueprint.sections.length)
  )
    throw new Error('A fixed mock must list each blueprint section once.');

  // An augmenting path can reassign a previous slot when pools overlap.
  const pools = slots.map(({ pool }, index) =>
    stream.fork(String(index)).shuffle(pool),
  );
  const assigned = new Map<number, string>();
  const owners = new Map<string, number>();
  function assign(index: number, seen: Set<string>): boolean {
    for (const template of pools[index] ?? []) {
      if (seen.has(template)) continue;
      seen.add(template);
      const previous = owners.get(template);
      if (previous !== undefined && !assign(previous, seen)) continue;
      owners.set(template, index);
      assigned.set(index, template);
      return true;
    }
    return false;
  }
  if (!fixedSections && slots.some((_, index) => !assign(index, new Set())))
    throw new Error(
      'The blueprint cannot assign distinct templates to all parts.',
    );

  let slot = 0;
  const used = new Set<string>();
  return blueprint.sections.map(({ parts, ...section }) => {
    const authored = fixedSections?.get(section.id);
    if (fixedSections && authored?.length !== parts.length)
      throw new Error(
        `Fixed mock section “${section.id}” must supply one item per part.`,
      );
    const items = parts.map(({ pool, marks }, index) => {
      const drawn = authored?.[index];
      const template = drawn?.template ?? assigned.get(slot);
      const itemSeed =
        drawn?.seed ?? stream.fork(String(slot)).int(0, 0xffffffff);
      slot++;
      if (!template || !pool.includes(template))
        throw new Error(
          `The template for section “${section.id}”, part ${String(index + 1)}, must come from its pool.`,
        );
      if (used.has(template))
        throw new Error(`A mock cannot repeat template “${template}”.`);
      used.add(template);
      return { template, seed: itemSeed, marks };
    });
    return { ...section, items };
  });
}

/** Order checkpoint questions as authored while drawing fresh parameters for each run. */
export function checkpointPlan(
  module: Pick<Module, 'id' | 'title' | 'outcomes' | 'checkpoint'>,
  seed: number,
): PlannedSection[] {
  const stream = seedFrom(module.id, seed);
  return [
    {
      id: module.id,
      title: module.title,
      marks: module.checkpoint.items.reduce((sum, { marks }) => sum + marks, 0),
      compulsory: true,
      outcomes: module.outcomes,
      items: module.checkpoint.items.map((item) => ({
        ...item,
        seed: stream.int(0, 0xffffffff),
      })),
    },
  ];
}

/** Resolve authored choice groups and retain compatibility with a single legacy group. */
export function examChoices(blueprint: ExamBlueprint): ChoiceGroup[] {
  const { choiceGroups, chooseN } = blueprint.rules;
  return (
    choiceGroups ??
    (chooseN === undefined
      ? []
      : [
          {
            id: 'optional',
            chooseN,
            sections: blueprint.sections
              .filter(({ compulsory }) => !compulsory)
              .map(({ id }) => id),
          },
        ])
  );
}

/** Take each group's first nominations, then answers, then remaining blank slots. */
export function countQuestions(
  plan: readonly { id: string }[],
  groups: readonly ChoiceGroup[],
  nominations: readonly string[],
  answered: readonly string[],
) {
  const optional = new Set(groups.flatMap(({ sections }) => sections));
  const counted = new Set(
    groups.flatMap(({ sections, chooseN }) => {
      const members = new Set(sections);
      return [
        ...new Set(
          [...nominations, ...answered, ...sections].filter((id) =>
            members.has(id),
          ),
        ),
      ].slice(0, chooseN);
    }),
  );
  return plan
    .filter(({ id }) => !optional.has(id) || counted.has(id))
    .map(({ id }) => id);
}
