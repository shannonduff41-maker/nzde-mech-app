import { dashboardContent } from 'virtual:content/dashboard';

import {
  creditTracker,
  recentMistakes,
  studyPace,
  studyStreak,
} from './dashboard-data';
import { allowsContext } from '../../content/contexts';
import { contentIndex } from '../../content/load';
import { reviewDay } from '../../engine/srs/queue';
import { hasDashboardRecords } from '../../storage/initial-reads';
import { loadStudyGates } from '../study-gates';

export function lessonPath(id: string) {
  const [paper = '', module = '', lesson = ''] = id.split('.');
  return `/p/${paper}/m/${module}/l/${lesson}`;
}

function currentStudy(
  tiles: ReturnType<typeof creditTracker>['tiles'],
  gates: Awaited<ReturnType<typeof loadStudyGates>>,
  now: Date,
  showRailContext: boolean,
) {
  const { modules } = dashboardContent;
  const today = reviewDay(now).slice(0, 7);
  const unfinished = tiles.filter(
    ({ code, official, earned }) =>
      !official && !earned && !gates.access(code).blocked,
  );
  const candidates = unfinished.filter((paper) =>
    paper.modules.some(
      (id) => modules[id]?.lessons.length && !gates.access(id).blocked,
    ),
  );
  const paper =
    candidates.find(({ status }) => status === 'in-progress') ??
    candidates.find(
      ({ plannedStart, plannedEnd }) =>
        plannedStart &&
        plannedStart <= today &&
        plannedEnd &&
        today <= plannedEnd,
    ) ??
    candidates[0] ??
    unfinished[0];
  if (!paper) return;
  const openModules = paper.modules.filter(
    (id) => modules[id] && !gates.access(id).blocked,
  );
  const moduleId =
    openModules.find((id) =>
      modules[id]?.lessons.some(
        (lesson) => gates.access(lesson.id).status !== 'mastered',
      ),
    ) ??
    openModules.find((id) => gates.access(id).status !== 'mastered') ??
    openModules[0];
  const module = moduleId ? modules[moduleId] : undefined;
  const next = module?.lessons.find(
    ({ id }) => gates.access(id).status !== 'mastered',
  );
  const quick = module?.quick.some(
    (template) =>
      allowsContext(template, showRailContext) &&
      !gates.questionAccess(template.id, moduleId).blocked,
  );
  const outcomes = paper.outcomes.map(({ id, text }) => ({
    id,
    text,
    status: gates.outcomeStatus.get(id) ?? 'available',
  }));
  const mock = gates.assessments.get(paper.code)?.mocks?.at(-1);
  return {
    paper,
    moduleId,
    module,
    next,
    quick,
    outcomes,
    mock,
    hasMock: contentIndex.examPapers?.includes(paper.code) ?? false,
  };
}

/** Use one clock for review, evidence and activity. */
export async function loadDashboard(now = new Date()) {
  const hasRecords = await hasDashboardRecords();
  const snapshot = hasRecords
    ? import('../../storage/mastery-snapshot').then(({ readMasterySnapshot }) =>
        readMasterySnapshot(),
      )
    : Promise.resolve({
        profile: undefined,
        evidence: [],
        checkpoints: [],
        progress: [],
        exams: [],
      });
  const activityRead = hasRecords
    ? import('../../storage/dashboard-activity').then(
        ({ readDashboardActivity }) => readDashboardActivity(now),
      )
    : { activity: [], attempts: [], recordedMs: 0 };
  const gatesPromise = loadStudyGates(now, () => snapshot);
  const [{ profile, progress }, gates, activity] = await Promise.all([
    snapshot,
    gatesPromise,
    activityRead,
  ]);
  const due = progress.some(({ completed }) => completed)
    ? await (
        await import('../review/review-queue')
      ).loadDailyReviewCount(now, gatesPromise)
    : 0;
  const tracker = creditTracker(
    contentIndex.papers,
    gates.officialPasses,
    (id) => gates.access(id).status,
  );
  const knownMistakes = recentMistakes(activity.attempts, now);
  const mistakes = knownMistakes.map((entry) => {
    const authored = dashboardContent.misconceptions[entry.id];
    const fixLesson = authored?.fixLesson;
    return {
      ...entry,
      description: authored?.description ?? entry.id.replaceAll('-', ' '),
      fix:
        fixLesson &&
        dashboardContent.modules[
          fixLesson.split('.').slice(0, 2).join('.')
        ]?.lessons.some(({ id }) => id === fixLesson) &&
        !gates.access(fixLesson).blocked
          ? lessonPath(fixLesson)
          : undefined,
    };
  });
  return {
    name: profile?.name.trim(),
    onboarding: profile?.settings.onboardingComplete !== true,
    tracker,
    current: currentStudy(
      tracker.tiles,
      gates,
      now,
      profile?.settings.showRailContext !== false,
    ),
    outcomeStatus: gates.outcomeStatus,
    due,
    mistakes,
    pace: studyPace(tracker.total, profile?.planStart, profile?.planEnd),
    streak: studyStreak(
      [
        ...activity.activity,
        ...progress.flatMap(({ opened, completed }) =>
          completed ? [opened, completed] : [opened],
        ),
      ],
      now,
    ),
    recordedMinutes: Math.floor(activity.recordedMs / 60_000),
  };
}
