import { State } from 'ts-fsrs';

import { contentIndex, loadPracticePaper } from '../../content/load';
import { reviewCards } from '../../content/review-cards';
import { buildReviewQueue } from '../../engine/srs/queue';
import { reviewRepository } from '../../storage/review';

export async function loadReviewQueue(now: Date) {
  const { contentVersion } = contentIndex;
  const snapshot = await reviewRepository.snapshot(now, contentVersion);
  const codes = new Set(
    [...snapshot.studied].map((id) => id.split('.')[0] ?? ''),
  );
  const papers = await Promise.all([...codes].map(loadPracticePaper));
  const candidates = papers.flatMap((paper) =>
    paper
      ? reviewCards(paper, snapshot.studied).map((card) => {
          const state = snapshot.states.get(card.id);
          return {
            id: card.id,
            lesson: card.lesson,
            card,
            paper,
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
      snapshot.studied,
      now,
      snapshot.limits,
      snapshot.used,
      history,
    ),
    studied: snapshot.studied,
    used: snapshot.used,
    limits: snapshot.limits,
    drafts: snapshot.drafts,
    now,
  };
}

/** Count the cards the dashboard can offer now, including new cards within the daily limit. */
export async function loadDailyReviewCount(now = new Date()) {
  return (await loadReviewQueue(now)).queue.length;
}
