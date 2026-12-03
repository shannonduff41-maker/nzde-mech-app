import { available, templateModule } from './access.ts';
import { isMastered, outcomeHistory } from './scores.ts';

import type { UnlockState, UnlockStatus } from './access.ts';
import type { MockAssessment } from './assessments.ts';
import type { Checkpoint, MasteryEvidence, Outcome } from './scores.ts';
import type {
  MasteryConfig,
  Module,
  Paper,
  Programme,
} from '../../content/schema/index.ts';

export type GatePaper = Pick<
  Paper,
  | 'code'
  | 'title'
  | 'status'
  | 'credits'
  | 'level'
  | 'modules'
  | 'prerequisites'
  | 'hasLab'
> & {
  outcomes: readonly Outcome[];
  assessment: readonly Pick<Paper['assessment'][number], 'kind'>[];
};

export type GateModule = Pick<
  Module,
  'id' | 'title' | 'outcomes' | 'skills' | 'prerequisites'
> & {
  checkpointOutcomes?: readonly string[];
  lessons: readonly Pick<Module['lessons'][number], 'id' | 'skills'>[];
};

type CreditRule = NonNullable<
  Programme['papers'][number]['creditPrerequisite']
>;
export interface GateCatalogue {
  papers: readonly GatePaper[];
  modules: readonly GateModule[];
  creditRequirements?: readonly Pick<
    Programme['papers'][number],
    'code' | 'creditPrerequisite'
  >[];
}

export type StudyAttemptEvidence = MasteryEvidence & {
  ahead?: boolean | undefined;
  aheadFrom?: string | undefined;
};

type Progress = {
  lessonId: string;
  opened: string;
  completed?: string | undefined;
};
export interface PaperAssessment {
  mocks?: readonly MockAssessment[];
  studioComplete?: boolean;
  labComplete?: boolean;
}

export interface StudyEvidence<
  Event extends StudyAttemptEvidence = StudyAttemptEvidence,
> {
  evidence: readonly Event[];
  checkpoints: readonly Checkpoint[];
  progress: readonly Progress[];
  officialPasses: ReadonlySet<string>;
  assessments?: ReadonlyMap<string, PaperAssessment>;
  objectiveOutcomeEvidence?: (event: Event) => boolean;
}

/** Find the first cycle and return only its closed path, in traversal order. */
export function prerequisiteCycle(
  edges: ReadonlyMap<string, readonly string[]>,
): string[] | undefined {
  const path: string[] = [];
  const active = new Set<string>();
  const done = new Set<string>();

  function visit(id: string): string[] | undefined {
    if (active.has(id)) return [...path.slice(path.indexOf(id)), id];
    if (done.has(id)) return;
    active.add(id);
    path.push(id);
    for (const dependency of edges.get(id) ?? []) {
      const cycle = visit(dependency);
      if (cycle) return cycle;
    }
    path.pop();
    active.delete(id);
    done.add(id);
  }

  for (const id of edges.keys()) {
    const cycle = visit(id);
    if (cycle) return cycle;
  }
}

/** Build named and structural prerequisite edges. Credit counts are pooled awards. */
export function gateGraph({
  papers,
  modules,
  creditRequirements,
}: GateCatalogue) {
  const edges = new Map<string, readonly string[]>();
  const moduleById = new Map(modules.map((entry) => [entry.id, entry]));
  const previous = new Map<string, string>();
  const parent = new Map<string, string>();
  const creditRules = new Map<string, CreditRule>();
  for (const { code, creditPrerequisite } of creditRequirements ?? []) {
    if (creditPrerequisite) creditRules.set(code, creditPrerequisite);
  }
  const gated = new Set<string>();
  for (const paper of papers) {
    edges.set(paper.code, paper.prerequisites);
    if (paper.prerequisites.length || creditRules.has(paper.code))
      gated.add(paper.code);
    paper.modules.forEach((id, index) => {
      const module = moduleById.get(id);
      if (!module) return;
      const prior = paper.modules[index - 1];
      if (prior) previous.set(id, prior);
      parent.set(id, paper.code);
      if (prior || module.prerequisites.length || gated.has(paper.code))
        gated.add(id);
      edges.set(id, [
        paper.code,
        ...module.prerequisites,
        ...(prior ? [prior] : []),
      ]);
      for (const lesson of module.lessons) {
        parent.set(lesson.id, id);
        edges.set(lesson.id, [id]);
        if (gated.has(id)) gated.add(lesson.id);
      }
    });
  }
  return {
    edges,
    papers,
    modules: moduleById,
    parent,
    previous,
    creditRules,
    gated,
  };
}

/** Validate the paths to paper completion as well as the visible study routes. */
export function prerequisiteProblem(graph: ReturnType<typeof gateGraph>) {
  const direct = prerequisiteCycle(graph.edges);
  if (direct)
    return {
      id: direct[0],
      message: `Prerequisite cycle: ${direct.join(' → ')}.`,
    };
  const completion = (code: string) => `${code} completion`;
  const dependencies = new Map(graph.edges);
  for (const { code, prerequisites, modules } of graph.papers) {
    dependencies.set(code, prerequisites.map(completion));
    dependencies.set(completion(code), [code, ...modules]);
  }
  const cycle = prerequisiteCycle(dependencies);
  if (cycle)
    return {
      id: cycle[0]?.split(' ')[0],
      message: `Prerequisite cycle: ${cycle.join(' → ')}.`,
    };

  // Treat every reachable study node as passable to validate the authoring, without
  // assuming the learner will already hold official passes to break a circular dependency.
  const reachable = new Set<string>();
  const creditCount = (id: string, rule: CreditRule) =>
    graph.papers
      .filter(
        ({ code, level }) =>
          code !== id &&
          level >= rule.minimumLevel &&
          reachable.has(completion(code)),
      )
      .reduce((total, { credits }) => total + credits, 0);
  let previous: number;
  do {
    previous = reachable.size;
    for (const [id, required] of dependencies) {
      if (reachable.has(id) || !required.every((key) => reachable.has(key)))
        continue;
      const rule = graph.creditRules.get(id);
      if (!rule || creditCount(id, rule) >= rule.minimumCredits)
        reachable.add(id);
    }
  } while (reachable.size > previous);
  for (const [id, rule] of graph.creditRules) {
    const credits = creditCount(id, rule);
    if (credits < rule.minimumCredits)
      return {
        id,
        message: `Credit prerequisite for ${id} requires ${String(rule.minimumCredits)} credits at Level ${String(rule.minimumLevel)} or above, but only ${String(credits)} can be earned before this gate opens. Check the credit threshold and prerequisite paths.`,
      };
  }
}

/** Determine whether the submitted work meets the configured paper assessment requirements. */
export function passesPaperAssessment(
  paper: GatePaper,
  result: PaperAssessment | undefined,
  cfg: MasteryConfig,
) {
  if (!result || (paper.hasLab && !result.labComplete)) return false;
  if (!paper.assessment.some(({ kind }) => kind === 'exam'))
    return result.studioComplete === true;
  const qualifying = (result.mocks ?? []).filter(
    ({ percent, sections }) =>
      percent >= cfg.mockPassPercent &&
      sections.length > 0 &&
      sections.every((score) => score >= cfg.mockSectionMinPercent),
  );
  return new Set(qualifying.map(({ id }) => id)).size >= cfg.requiredMocks;
}

function status(
  reasons: readonly string[],
  current: boolean,
  past: boolean,
  started: boolean,
): UnlockState {
  return {
    status: reasons.length
      ? 'locked'
      : current
        ? 'mastered'
        : past
          ? 'needs-refresh'
          : started
            ? 'in-progress'
            : 'available',
    reasons,
  };
}

function scopedOutcomes(paper: GatePaper, module: GateModule): Outcome[] {
  const assessed = module.checkpointOutcomes ?? module.outcomes;
  return paper.outcomes
    .filter(({ id }) => module.outcomes.includes(id))
    .map((lo) => ({
      ...lo,
      skills: lo.skills.filter(({ id }) => module.skills.includes(id)),
      checkpointModules: assessed.includes(lo.id) ? [module.id] : [],
    }));
}

/** Resolve paper, module and lesson gates against an immutable snapshot at the supplied instant. */
export function unlockState<Event extends StudyAttemptEvidence>(
  graph: ReturnType<typeof gateGraph>,
  study: StudyEvidence<Event>,
  now: Date,
  cfg: MasteryConfig,
) {
  const events = study.evidence.filter(({ at }) => Date.parse(at) <= +now);
  const datedCheckpoints = study.checkpoints.filter(
    ({ at }) => Date.parse(at) <= +now,
  );
  const progress = new Map(study.progress.map((row) => [row.lessonId, row]));
  const papers = new Map(graph.papers.map((paper) => [paper.code, paper]));
  let evidence = events.filter(({ ahead }) => !ahead);
  let checkpoints = datedCheckpoints.filter(({ ahead }) => !ahead);
  const releasedCheckpoints = new Set<Checkpoint>();
  const states = new Map<string, UnlockState>();
  const outcomes = new Map<string, UnlockStatus>();
  const passed = new Set(study.officialPasses);
  const workedScopes = new Set<string>();
  const released = new Set<Event>();
  // A pooled award or newly eligible ahead attempt can unlock another part of the DAG.
  // Each pass adds an award, an evidence event or an eligible checkpoint.
  for (;;) {
    const previousAwards = passed.size;
    const byOutcome = new Map<string, Event[]>();
    for (const event of evidence) {
      const entries = byOutcome.get(event.loId);
      if (entries) entries.push(event);
      else byOutcome.set(event.loId, [event]);
    }

    const scoreCache = new Map<
      string,
      { current: boolean; past: boolean; worked: boolean }
    >();
    function result(lo: Outcome, scope: string, paperOutcome = false) {
      const key = `${scope}:${lo.id}`;
      const cached = scoreCache.get(key);
      if (cached) return cached;
      const events = byOutcome.get(lo.id) ?? [];
      const relevant =
        paperOutcome && study.objectiveOutcomeEvidence
          ? events.filter(study.objectiveOutcomeEvidence)
          : events;
      const checks = checkpoints.filter(({ moduleId }) =>
        lo.checkpointModules?.includes(moduleId),
      );
      const current = isMastered(lo, relevant, checks, now, cfg);
      const history = outcomeHistory(lo, relevant, checks, now, cfg);
      const summary = {
        current,
        past: current || history.mastered,
        worked: history.worked,
      };
      scoreCache.set(key, summary);
      return summary;
    }

    function worked(lo: Outcome, moduleId: string) {
      const key = `${moduleId}:${lo.id}`;
      if (workedScopes.has(key)) return true;
      const passed = result(lo, moduleId).worked;
      if (passed) workedScopes.add(key);
      return passed;
    }

    const paperResults = new Map(
      graph.papers.map((paper) => {
        const scores = paper.outcomes.map((lo) => {
          const checkpointModules = paper.modules.filter((id) => {
            const module = graph.modules.get(id);
            return (module?.checkpointOutcomes ?? module?.outcomes)?.includes(
              lo.id,
            );
          });
          const score = result({ ...lo, checkpointModules }, paper.code, true);
          outcomes.set(
            lo.id,
            status([], score.current, score.past, byOutcome.has(lo.id)).status,
          );
          return score;
        });
        const assessed =
          paper.status === 'complete' &&
          scores.length > 0 &&
          passesPaperAssessment(paper, study.assessments?.get(paper.code), cfg);
        const current = assessed && scores.every((score) => score.current);
        const past = assessed && scores.every((score) => score.past);
        if (past) passed.add(paper.code);
        return [paper.code, { current, past }];
      }),
    );

    function visit(id: string): UnlockState {
      const known = states.get(id);
      if (known) return known;
      const parentId = graph.parent.get(id);
      const parentState = parentId ? visit(parentId) : available;
      const parentReasons = parentState.reasons;
      const paper = papers.get(id);
      const module = graph.modules.get(id);
      let state = available;
      if (paper) {
        const reasons = passed.has(id)
          ? []
          : paper.prerequisites
              .filter((code) => !passed.has(code))
              .map(
                (code) =>
                  `Master ${code} ${papers.get(code)?.title ?? ''} or record an official pass in Settings.`,
              );
        const rule = graph.creditRules.get(id);
        if (rule && !passed.has(id)) {
          const credits = graph.papers
            .filter(
              ({ code, level }) =>
                code !== id && level >= rule.minimumLevel && passed.has(code),
            )
            .reduce((total, { credits }) => total + credits, 0);
          if (credits < rule.minimumCredits)
            reasons.push(
              `Earn ${String(rule.minimumCredits)} credits at Level ${String(rule.minimumLevel)} or above. You have ${String(credits)}.`,
            );
        }
        const score = paperResults.get(id);
        const started =
          [...progress.keys()].some((lessonId) =>
            lessonId.startsWith(`${id}.`),
          ) || evidence.some(({ loId }) => loId.startsWith(`${id}.`));
        state = status(
          reasons,
          score?.current ?? false,
          score?.past ?? false,
          started,
        );
      } else if (module) {
        const reasons = [...parentReasons];
        for (const dependency of module.prerequisites) {
          const required = graph.modules.get(dependency);
          const owner = papers.get(graph.parent.get(dependency) ?? '');
          if (!required || !owner) continue;
          for (const lo of scopedOutcomes(owner, required)) {
            if (!worked(lo, dependency)) {
              const label = lo.id.split('.').at(-1) ?? lo.id;
              reasons.push(
                `Reach ${String(cfg.workingPercent)}% on ${label} in ${required.title}.`,
              );
            }
          }
        }
        const priorId = graph.previous.get(id);
        if (
          priorId &&
          !checkpoints.some(
            ({ moduleId, percent }) =>
              moduleId === priorId && percent >= cfg.checkpointPassPercent,
          )
        ) {
          reasons.push(
            `Pass the ${graph.modules.get(priorId)?.title ?? priorId} checkpoint with at least ${String(cfg.checkpointPassPercent)}%.`,
          );
        }
        const owner = papers.get(parentId ?? '');
        const scores = owner
          ? scopedOutcomes(owner, module).map((lo) => result(lo, module.id))
          : [];
        const started =
          module.lessons.some(({ id }) => progress.has(id)) ||
          checkpoints.some(({ moduleId }) => moduleId === id) ||
          evidence.some(({ templateId }) => templateModule(templateId) === id);
        state = status(
          reasons,
          scores.length > 0 && scores.every(({ current }) => current),
          scores.length > 0 && scores.every(({ past }) => past),
          started,
        );
      } else if (parentId) {
        const lesson = progress.get(id);
        state = status(parentReasons, !!lesson?.completed, false, !!lesson);
      }
      states.set(id, state);
      return state;
    }

    states.clear();
    for (const id of graph.edges.keys()) visit(id);
    for (const event of events) {
      const { ahead, aheadFrom, templateId } = event;
      if (
        ahead &&
        states.has(templateModule(templateId)) &&
        states.get(templateModule(templateId))?.status !== 'locked' &&
        (!aheadFrom ||
          (states.has(aheadFrom) && states.get(aheadFrom)?.status !== 'locked'))
      ) {
        released.add(event);
      }
    }
    const next = events.filter((event) => !event.ahead || released.has(event));
    for (const checkpoint of datedCheckpoints) {
      const state = states.get(checkpoint.moduleId);
      if (checkpoint.ahead && state && state.status !== 'locked')
        releasedCheckpoints.add(checkpoint);
    }
    const nextCheckpoints = datedCheckpoints.filter(
      (row) => !row.ahead || releasedCheckpoints.has(row),
    );
    if (
      next.length === evidence.length &&
      nextCheckpoints.length === checkpoints.length &&
      passed.size === previousAwards
    )
      break;
    evidence = next;
    checkpoints = nextCheckpoints;
  }

  return {
    state: (id: string): UnlockState => states.get(id) ?? available,
    outcomes,
    evidence,
    passed,
  };
}
