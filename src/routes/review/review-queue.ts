import { State } from 'ts-fsrs';

import { allowsContext } from '../../content/contexts';
import { contentIndex, loadPracticePaper } from '../../content/load';
import { reviewCards } from '../../content/review-cards';
import { buildReviewQueue } from '../../engine/srs/queue';
import { reviewRepository } from '../../storage/review';
import { loadStudyGates } from '../study-gates';

export async function loadReviewQueue(
  now: Date,
  studyGates = loadStudyGates(now),
) {
  const { contentVersion } = contentIndex;
  const [snapshot, gates] = await Promise.all([
    reviewRepository.snapshot(now, contentVersion),
    studyGates,
  ]);
  const codes = new Set(
    [...snapshot.studied].map((id) => id.split('.')[0] ?? ''),
  );
  const papers = await Promise.all([...codes].map(loadPracticePaper));
  const studied = new Set(
    [...snapshot.studied].filter((id) => !gates.access(id).blocked),
  );
  const candidates = papers.flatMap((paper) =>
    paper
      ? reviewCards(paper, studied).flatMap((card) => {
          if (card.kind === 'template') {
            const template = paper.templates.find(
              ({ id }) => id === card.template,
            );
            if (!template || !allowsContext(template, snapshot.showRailContext))
              return [];
          }
          const access =
            card.kind === 'template'
              ? gates.questionAccess(card.template, card.lesson)
              : gates.access(card.lesson);
          if (access.blocked) return [];
          const state = snapshot.states.get(card.id);
          return {
            id: card.id,
            lesson: card.lesson,
            card,
            paper,
            access,
            state,
            ...(state?.schedule
              ? {
                  due: state.schedule.fsrs.due,
                  lapsed: state.schedule.fsrs.state === State.Relearning,
                }
              : {}),
          };
        })
      : [],
  );
  const lessons = new Map(candidates.map(({ id, lesson }) => [id, lesson]));
  const history = snapshot.reviewedIds.flatMap((id) => lessons.get(id) ?? []);
  return {
    contentVersion,
    candidates,
    queue: buildReviewQueue(
      candidates,
      studied,
      now,
      snapshot.limits,
      snapshot.used,
      history,
    ),
    studied,
    used: snapshot.used,
    limits: snapshot.limits,
    drafts: snapshot.drafts,
    now,
  };
}

/** Count the cards the dashboard can offer now, including new cards within the daily limit. */
export async function loadDailyReviewCount(
  now = new Date(),
  studyGates?: ReturnType<typeof loadStudyGates>,
) {
  return (await loadReviewQueue(now, studyGates)).queue.length;
}
