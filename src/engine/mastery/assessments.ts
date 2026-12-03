import type { ChoiceGroup, ExamBlueprint } from '../../content/schema/exam.ts';

export interface MockAssessment {
  id: string;
  percent: number;
  sections: readonly number[];
}

export interface MockGate extends Pick<ExamBlueprint, 'totalMarks'> {
  sections: readonly Pick<
    ExamBlueprint['sections'][number],
    'id' | 'marks' | 'compulsory'
  >[];
  chooseN: number;
  choiceGroups?: ChoiceGroup[];
  fixedMocks: readonly string[];
}

/** Summarise a complete submitted mock using its authored section marks. */
export function mockAssessment(
  result: {
    mockId: string;
    seed: number;
    phase: string;
    results?: Record<string, { awarded: number; max: number }> | undefined;
  },
  blueprint: MockGate,
): MockAssessment | undefined {
  if (
    result.phase !== 'submitted' ||
    !result.results ||
    result.mockId.startsWith('mini:')
  )
    return;
  const entries = Object.entries(result.results);
  const sections = new Map(entries);
  let optional = 0;
  let awarded = 0;
  const scores: number[] = [];
  for (const section of blueprint.sections) {
    const mark = sections.get(section.id);
    if (!mark) {
      if (section.compulsory) return;
      continue;
    }
    if (mark.max !== section.marks) return;
    if (!section.compulsory) optional += 1;
    scores.push((mark.awarded / mark.max) * 100);
    awarded += mark.awarded;
  }
  const groups = blueprint.choiceGroups;
  if (
    scores.length !== entries.length ||
    (groups
      ? groups.some(
          ({ sections: ids, chooseN }) =>
            ids.filter((id) => sections.has(id)).length !== chooseN,
        )
      : optional !== blueprint.chooseN)
  )
    return;
  return {
    id: blueprint.fixedMocks.includes(result.mockId)
      ? result.mockId
      : `${result.mockId}:${String(result.seed)}`,
    percent: (awarded / blueprint.totalMarks) * 100,
    sections: scores,
  };
}
