import { useLayoutEffect, useRef, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';

import { ConceptReview } from './concept-review';
import { ReviewFeedback } from './review-feedback';
import { holdUpdate } from '../../pwa/update-guard';
import { reviewRepository } from '../../storage/review';
import { reviewDraft } from '../../storage/review-schema';
import { EmptyState } from '../../ui/components/empty-state';
import { GateNotice } from '../../ui/components/gate-notice';
import { StudyLink } from '../../ui/components/study-link';
import styles from '../../ui/practice/practice.module.css';
import { PracticeSession } from '../practice/practice-session';
import { loadStudyGates } from '../study-gates';

import type { loader } from './loader';
import type { ReviewResult } from '../../storage/review-schema';

export default function Review() {
  const { active, savedText, contentVersion, remaining, studied, capReached } =
    useLoaderData<typeof loader>();
  const { revalidate } = useRevalidator();
  const [completed, setCompleted] = useState<{
    key: string;
    result: ReviewResult;
  }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const key = active ? `${active.draft.cardId}:${active.draft.startedAt}` : '';
  const result =
    completed?.key === key ? completed.result : active?.draft.result;
  const [moved, setMoved] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (!key && moved) title.current?.focus();
  }, [key, moved]);

  async function advance(at: string) {
    if (!active || pending) return;
    setPending(true);
    setError('');
    const release = holdUpdate();
    try {
      await reviewRepository.dismiss(contentVersion, active.draft.cardId, at);
      setMoved(true);
      await revalidate();
    } catch {
      setError('Could not open the next card. Try again.');
    } finally {
      release();
      setPending(false);
    }
  }

  const count = Math.max(0, remaining - Number(completed?.key === key));
  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 tabIndex={-1} ref={title}>
          Review
        </h1>
        <p>
          {count} {count === 1 ? 'card' : 'cards'} ready today
        </p>
        {active && <p>{active.lessonTitle}</p>}
      </header>
      {active?.kind === 'concept' && <GateNotice access={active.access} />}
      {active?.kind === 'concept' ? (
        <ConceptReview
          key={key}
          card={active.card}
          initial={active.draft}
          savedText={savedText}
          pending={pending}
          focus={moved}
          onNext={(at) => {
            void advance(at);
          }}
          persist={async (previous, draft, completion) => {
            if (
              completion &&
              (await loadStudyGates()).access(active.target.lesson).blocked
            ) {
              throw new Error('This lesson is locked.');
            }
            const text = await reviewRepository.save(
              contentVersion,
              previous,
              active.target,
              draft,
              completion,
            );
            const { result } = reviewDraft.parse(JSON.parse(text));
            if (result) setCompleted({ key, result });
            return text;
          }}
        />
      ) : active?.kind === 'template' ? (
        <PracticeSession
          key={key}
          initial={active.question}
          view={active.view}
          initialDraft={active.draft.question}
          savedText={savedText}
          review={{
            pending,
            focus: moved,
            feedback: result && <ReviewFeedback result={result} />,
            onNext: () => {
              if (result) void advance(result.at);
            },
          }}
          persist={async (previous, question, attempt) => {
            const text = await reviewRepository.save(
              contentVersion,
              previous,
              active.target,
              { ...active.draft, question },
              attempt && { attempt },
            );
            const { result } = reviewDraft.parse(JSON.parse(text));
            if (result) setCompleted({ key, result });
            return text;
          }}
        />
      ) : (
        <EmptyState
          title={studied ? 'You’re caught up' : 'No cards to review yet'}
        >
          <p>
            {capReached
              ? 'You’ve reached your daily review limit. Come back tomorrow.'
              : studied
                ? 'Come back when more cards are due, or study another lesson.'
                : 'Finish a lesson to add its cards to your review queue.'}
          </p>
          <StudyLink to="/study" status="Study">
            Browse study material
          </StudyLink>
        </EmptyState>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
