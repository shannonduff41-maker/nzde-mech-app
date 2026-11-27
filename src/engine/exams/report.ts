export interface Score {
  awarded: number;
  max: number;
  durationMs: number;
}

type QuestionScore = Score & { sectionId: string; outcomeId: string };
type ScoreRow = Score & { id: string };

function sum(rows: readonly Score[]): Score {
  return rows.reduce(
    (score, row) => ({
      awarded: score.awarded + row.awarded,
      max: score.max + row.max,
      durationMs: score.durationMs + row.durationMs,
    }),
    { awarded: 0, max: 0, durationMs: 0 },
  );
}

/** Add each counted question once to the paper, its section and its primary outcome. */
export function assessmentReport(questions: readonly QuestionScore[]) {
  function group(key: 'sectionId' | 'outcomeId'): ScoreRow[] {
    const groups = new Map<string, QuestionScore[]>();
    for (const question of questions) {
      const id = question[key];
      const group = groups.get(id) ?? [];
      group.push(question);
      groups.set(id, group);
    }
    return [...groups].map(([id, rows]) => ({ id, ...sum(rows) }));
  }
  return {
    total: sum(questions),
    sections: group('sectionId'),
    outcomes: group('outcomeId'),
  };
}
