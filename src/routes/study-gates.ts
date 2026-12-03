import { gateContent } from 'virtual:content/gates';

import { contentIndex } from '../content/load';
import { studyAccess, templateModule } from '../engine/mastery/access';
import { mockAssessment } from '../engine/mastery/assessments';
import { gateGraph, unlockState } from '../engine/mastery/gates';
import { isUnaidedCorrect } from '../engine/mastery/scores';
import { studioProgress } from '../engine/studio/progress';
import {
  latestStudioDrafts,
  studioCaseId,
  studioDraftKey,
} from '../storage/studio-keys';

import type { PaperAssessment } from '../engine/mastery/gates';
import type { readMasteryStart } from '../storage/initial-reads';

export const studyStatusLabels = {
  available: 'Available',
  locked: 'Locked',
  'in-progress': 'In progress',
  mastered: 'Mastered',
  'needs-refresh': 'Needs refresh',
};

const programme = gateGraph({
  papers: contentIndex.papers,
  modules: gateContent.gateModules,
  creditRequirements: contentIndex.programme?.papers ?? [],
});
const examples = gateGraph({
  papers: gateContent.examplePapers,
  modules: gateContent.exampleGateModules,
});

type Snapshot = Awaited<ReturnType<typeof readMasteryStart>>;

/** Translate authored assessment results from the study records into paper mastery evidence. */
function assessmentEvidence(snapshot: Snapshot, now: Date) {
  const assessments = new Map<string, PaperAssessment>();
  for (const [code, result] of Object.entries(
    snapshot.profile?.paperCompletion ?? {},
  )) {
    if (result)
      assessments.set(code, {
        ...(result.studioComplete ? { studioComplete: true } : {}),
        ...(result.labComplete ? { labComplete: true } : {}),
      });
  }
  for (const exam of [...snapshot.exams].sort((a, b) =>
    a.updatedAt.localeCompare(b.updatedAt),
  )) {
    if (exam.session?.moduleId) continue;
    const blueprint = gateContent.mockGates[exam.paper];
    if (!blueprint || Date.parse(exam.updatedAt) > +now) continue;
    const mock = mockAssessment(exam, blueprint);
    if (!mock) continue;
    const previous = assessments.get(exam.paper);
    assessments.set(exam.paper, {
      ...previous,
      mocks: [...(previous?.mocks ?? []), mock],
    });
  }
  return assessments;
}

/** Read progress and evaluate study gates together, with a clock supplied by the caller. */
export async function loadStudyGates(
  now = new Date(),
  readSnapshot: () => ReturnType<typeof readMasteryStart> = async () =>
    (await import('../storage/mastery-snapshot')).readMasterySnapshot(),
) {
  const snapshot = await readSnapshot();
  const officialPasses = new Set(
    Object.entries(snapshot.profile?.officialResults ?? {}).flatMap(
      ([code, result]) => (result?.passed ? [code] : []),
    ),
  );
  const drafts = latestStudioDrafts(snapshot.studioDrafts ?? []);
  const studio = new Map(
    Object.entries(gateContent.studioGates).map(([paper, rule]) => [
      paper,
      studioProgress(
        rule,
        (caseId, artefactId) =>
          drafts.get(studioDraftKey(studioCaseId(paper, caseId), artefactId))
            ?.text,
      ),
    ]),
  );
  const assessments = assessmentEvidence(snapshot, now);
  for (const [paper, progress] of studio)
    assessments.set(paper, {
      ...assessments.get(paper),
      studioComplete: progress.studioComplete,
    });
  const selfMarked = new Set(gateContent.selfMarkedTemplates);
  const study = {
    ...snapshot,
    officialPasses,
    assessments,
    objectiveOutcomeEvidence: ({ templateId }: { templateId: string }) =>
      !selfMarked.has(templateId),
  };
  const live = unlockState(programme, study, now, gateContent.mastery);
  const sample = unlockState(examples, study, now, gateContent.exampleMastery);
  const ahead = snapshot.profile?.settings.studyAhead === true;
  const access = (id: string) =>
    studyAccess(
      examples.edges.has(id) ? sample.state(id) : live.state(id),
      ahead,
    );
  function questionAccess(templateId: string, scope?: string) {
    const owner = access(templateModule(templateId));
    const source = scope ? access(scope) : undefined;
    const reasons: readonly string[] = [
      ...new Set([...(source?.reasons ?? []), ...owner.reasons]),
    ];
    return {
      blocked: owner.blocked || !!source?.blocked,
      ahead: owner.ahead || !!source?.ahead,
      reasons,
      aheadFrom:
        source?.ahead && scope?.includes('.')
          ? scope.split('.').slice(0, 2).join('.')
          : undefined,
    };
  }
  const evidence = [...new Set([...live.evidence, ...sample.evidence])];
  return {
    access,
    questionAccess,
    evidence,
    objectiveSkills: new Set(
      evidence.filter(isUnaidedCorrect).map(({ skillId }) => skillId),
    ),
    masteredPercent: gateContent.mastery.masteredPercent,
    outcomeStatus: live.outcomes,
    officialPasses,
    assessments: study.assessments,
    studio,
  };
}
