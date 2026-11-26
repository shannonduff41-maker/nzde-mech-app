import { loadReviewQueue } from './review-queue';
import { buildReviewQueue } from '../../engine/srs/queue';
import { prepareReviewDraw } from '../../engine/srs/review-seed';
import { loadPracticeTemplate, practicePresentation } from '../practice/loader';

import type { ReviewDraft } from '../../storage/review-schema';
import type { PracticeQuestion } from '../practice/loader';

export async function loader() {
  const {
    contentVersion,
    candidates,
    queue,
    studied,
    used,
    limits,
    drafts,
    now,
  } = await loadReviewQueue(new Date());
  const byId = new Map(candidates.map((entry) => [entry.id, entry]));
  const resume = drafts.flatMap(({ draft, text }) => {
    if (!draft) return [];
    const entry = byId.get(draft.cardId);
    if (!entry || !studied.has(entry.lesson)) return [];
    if (
      entry.card.kind !== draft.kind ||
      (entry.card.kind === 'template' &&
        draft.kind === 'template' &&
        entry.card.template !== draft.question.templateId)
    )
      return [];
    if (
      draft.result
        ? draft.result.at === entry.state?.schedule?.fsrs.last_review
        : (entry.state?.updatedAt ?? null) === draft.previousReview &&
          buildReviewQueue([entry], studied, now, limits, used).length
    )
      return [{ entry, draft, text }];
    return [];
  })[0];
  const next = resume?.entry ?? queue[0];
  const info = {
    contentVersion,
    savedText:
      resume?.text ?? drafts.find(({ cardId }) => cardId === next?.id)?.text,
    remaining: queue.length,
    studied: studied.size,
    capReached: used.total >= limits.total,
  };
  if (!next) return { ...info, active: undefined };

  const target = {
    cardId: next.id,
    lesson: next.lesson,
    updatedAt: next.state?.updatedAt,
  };
  const resumed = resume?.draft;
  const fields = {
    cardId: next.id,
    previousReview: target.updatedAt ?? null,
  };
  const source = next.paper.modules
    .flatMap(({ lessons }) => lessons)
    .find(({ id }) => id === next.lesson);
  const lessonTitle = source?.title ?? next.paper.paper.title;
  const { card } = next;
  if (card.kind === 'concept') {
    const draft: Extract<ReviewDraft, { kind: 'concept' }> =
      resumed?.kind === 'concept'
        ? resumed
        : {
            ...fields,
            kind: card.kind,
            startedAt: new Date().toISOString(),
            answer: '',
            shown: false,
          };
    return {
      ...info,
      active: {
        card,
        draft,
        target,
        lessonTitle,
        kind: card.kind,
        access: next.access,
      },
    };
  }
  const template = next.paper.templates.find(({ id }) => id === card.template);
  if (!template) throw new Error('The review question is unavailable.');
  const question: PracticeQuestion = {
    template,
    paper: next.paper,
    gateScope: next.lesson,
    ...('aheadFrom' in next.access ? { access: next.access } : {}),
  };
  const previous = resumed?.kind === 'template' ? resumed : undefined;
  if (previous) {
    const view = await practicePresentation(question, previous.question.seed);
    return {
      ...info,
      active: {
        draft: previous,
        question,
        view,
        target,
        lessonTitle,
        kind: card.kind,
      },
    };
  }
  const [{ preparePractice }, authored] = await Promise.all([
    import('../../content/pipeline/practice'),
    loadPracticeTemplate(question),
  ]);
  const draw = prepareReviewDraw(
    card.id,
    next.state?.schedule?.seed,
    (seed) => preparePractice(authored.template, seed),
    Object.keys(authored.template.params).length === 0
      ? undefined
      : (view) =>
          JSON.stringify([
            view.stemHtml,
            view.diagram,
            view.steps.map(({ promptHtml }) => promptHtml),
          ]),
  );
  const draft: Extract<ReviewDraft, { kind: 'template' }> = {
    ...fields,
    startedAt: new Date().toISOString(),
    kind: card.kind,
    question: {
      templateId: template.id,
      seed: draw.seed,
      units: {},
      responses: [],
      ...(question.access?.ahead ? { ahead: true } : {}),
      ...(question.access?.aheadFrom
        ? { aheadFrom: question.access.aheadFrom }
        : {}),
    },
  };
  return {
    ...info,
    active: {
      draft,
      question,
      view: draw.value,
      target,
      lessonTitle,
      kind: card.kind,
    },
  };
}
