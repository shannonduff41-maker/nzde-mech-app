import type { Difficulty } from '../../content/schema/question.ts';
import type { MasteryConfig } from '../../content/schema/shared.ts';

export interface MasteryEvidence {
  skillId: string;
  loId: string;
  templateId: string;
  timed: boolean;
  difficulty: Difficulty;
  scoreFraction: number;
  masteryCredit: number;
  at: string;
  /** New evidence records explicitly identify full marks earned objectively and unaided. */
  unaidedCorrect?: boolean | undefined;
}

export interface Outcome {
  id: string;
  skills: readonly { id: string }[];
  checkpointModules?: readonly string[];
}

export interface Checkpoint {
  moduleId: string;
  percent: number;
  at: string;
  ahead?: boolean | undefined;
}

const millisecondsPerDay = 24 * 60 * 60 * 1000;
type TimedEvidence = { event: MasteryEvidence; at: number };

/** Return the time-weighted fraction for the most recent eligible attempts on a skill. */
export function skillScore(
  skillId: string,
  evidence: readonly MasteryEvidence[],
  now: Date,
  cfg: MasteryConfig,
): number {
  const recent = evidence
    .flatMap((event, index) => {
      const at = Date.parse(event.at);
      return event.skillId === skillId && at <= +now
        ? [{ event, index, at }]
        : [];
    })
    .sort((a, b) => b.at - a.at || b.index - a.index)
    .slice(0, cfg.evidenceLimit);
  return scoreWindow(recent, cfg);
}

function scoreWindow(
  recent: readonly TimedEvidence[],
  cfg: MasteryConfig,
): number {
  const newest = recent[0]?.at;
  if (newest === undefined) return 0;
  let weightedScore = 0;
  let totalWeight = 0;
  for (const { event, at } of recent) {
    // Dividing each weight by the newest weight leaves the mean unchanged and avoids underflow.
    const weight =
      2 ** ((at - newest) / (millisecondsPerDay * cfg.halfLifeDays));
    weightedScore +=
      weight *
      Math.min(
        1,
        event.masteryCredit * cfg.difficultyWeights[event.difficulty],
      );
    totalWeight += weight;
  }
  return weightedScore / totalWeight;
}

/** Return an outcome percentage, limited by its weakest skill. */
export function outcomeScore(
  lo: Outcome,
  evidence: readonly MasteryEvidence[],
  now: Date,
  cfg: MasteryConfig,
): number {
  const relevant = evidence.filter(({ loId }) => loId === lo.id);
  const scores = lo.skills.map(({ id }) => skillScore(id, relevant, now, cfg));
  return limitByLowestSkill(scores, cfg);
}

function limitByLowestSkill(
  scores: readonly number[],
  cfg: MasteryConfig,
): number {
  if (!scores.length) return 0;
  const mean =
    scores.reduce((total, score) => total + score, 0) / scores.length;
  return Math.min(mean, cfg.lowestSkillMultiplier * Math.min(...scores)) * 100;
}

/** Check full, objective credit without assistance, including legacy capped records. */
export function isUnaidedCorrect(event: MasteryEvidence): boolean {
  return (
    event.unaidedCorrect ??
    (event.scoreFraction === 1 && event.masteryCredit === 1)
  );
}

/** Compare a percentage with a threshold at floating-point precision. */
export function meetsPercent(percent: number, threshold: number): boolean {
  return (
    percent >= threshold || threshold - percent <= Number.EPSILON * threshold
  );
}

function isExamSuccess(event: MasteryEvidence): boolean {
  return (
    (event.difficulty === 'exam' || event.difficulty === 'stretch') &&
    isUnaidedCorrect(event)
  );
}

function meetsMastery(
  score: number,
  covered: boolean,
  checkpoint: number,
  latestExam: number,
  now: number,
  cfg: MasteryConfig,
): boolean {
  return (
    covered &&
    checkpoint >= cfg.checkpointPassPercent &&
    meetsPercent(score, cfg.masteredPercent) &&
    now - latestExam <= cfg.examEvidenceMaxAgeDays * millisecondsPerDay
  );
}

function applies(lo: Outcome, checkpoint: Checkpoint) {
  return lo.checkpointModules?.includes(checkpoint.moduleId) ?? false;
}

/** Check the outcome score, skill coverage, latest relevant checkpoint and recent exam evidence. */
export function isMastered(
  lo: Outcome,
  evidence: readonly MasteryEvidence[],
  checkpoints: readonly Checkpoint[],
  now: Date,
  cfg: MasteryConfig,
): boolean {
  const skills = new Set(lo.skills.map(({ id }) => id));
  const relevant = evidence.filter(
    ({ skillId, loId, at }) =>
      loId === lo.id && skills.has(skillId) && Date.parse(at) <= +now,
  );
  const latest = checkpoints.reduce<Checkpoint | undefined>(
    (latest, check) =>
      applies(lo, check) &&
      Date.parse(check.at) <= +now &&
      (!latest || check.at >= latest.at)
        ? check
        : latest,
    undefined,
  );
  return meetsMastery(
    outcomeScore(lo, relevant, now, cfg),
    skills.size > 0 &&
      new Set(relevant.map(({ skillId }) => skillId)).size === skills.size,
    latest?.percent ?? -Infinity,
    relevant.reduce(
      (latest, event) =>
        isExamSuccess(event) ? Math.max(latest, Date.parse(event.at)) : latest,
      -Infinity,
    ),
    +now,
    cfg,
  );
}

/** Reconstruct whether the outcome ever reached the working and mastery thresholds. */
export function outcomeHistory(
  lo: Outcome,
  evidence: readonly MasteryEvidence[],
  checkpoints: readonly Checkpoint[],
  now: Date,
  cfg: MasteryConfig,
) {
  const windows = new Map(
    lo.skills.map(({ id }) => [id, new Array<TimedEvidence>()]),
  );
  const timeline = new Map<
    number,
    { events: MasteryEvidence[]; checkpoint?: number }
  >();
  function point(at: number): {
    events: MasteryEvidence[];
    checkpoint?: number;
  } {
    const saved = timeline.get(at);
    if (saved) return saved;
    const next = { events: [] };
    timeline.set(at, next);
    return next;
  }
  for (const event of evidence) {
    const at = Date.parse(event.at);
    if (event.loId === lo.id && windows.has(event.skillId) && at <= +now)
      point(at).events.push(event);
  }
  for (const checkpoint of checkpoints) {
    const at = Date.parse(checkpoint.at);
    if (applies(lo, checkpoint) && at <= +now)
      point(at).checkpoint = checkpoint.percent;
  }

  let worked = false;
  let mastered = false;
  let checkpoint = -Infinity;
  let latestExam = -Infinity;
  for (const [at, entry] of [...timeline].sort(([a], [b]) => a - b)) {
    for (const event of entry.events) {
      const window = windows.get(event.skillId);
      if (!window) continue;
      window.unshift({ event, at });
      if (window.length > cfg.evidenceLimit) window.pop();
      if (isExamSuccess(event)) latestExam = at;
    }
    checkpoint = entry.checkpoint ?? checkpoint;
    const scores = [...windows.values()].map((window) =>
      scoreWindow(window, cfg),
    );
    const score = limitByLowestSkill(scores, cfg);
    worked ||= meetsPercent(score, cfg.workingPercent);
    mastered ||= meetsMastery(
      score,
      windows.size > 0 &&
        [...windows.values()].every((window) => window.length > 0),
      checkpoint,
      latestExam,
      at,
      cfg,
    );
    if (worked && mastered) break;
  }
  return { worked, mastered };
}
