import { useId, useLayoutEffect, useRef, useState } from 'react';

import { ReviewFeedback } from './review-feedback';
import reviewStyles from './review.module.css';
import {
  matchConcept,
  reviewGrade,
  reviewGrades,
} from '../../engine/srs/grade';
import { reviewDraft } from '../../storage/review-schema';
import { Button } from '../../ui/components/button';
import styles from '../../ui/practice/practice.module.css';
import { saveFailed, useDraftSave } from '../../ui/practice/use-draft-save';

import type { Card } from '../../content/schema';
import type { ReviewGrade } from '../../engine/srs/grade';
import type { ReviewDraft } from '../../storage/review-schema';
import type { SaveDraft } from '../../ui/practice/use-draft-save';

type ConceptDraft = Extract<ReviewDraft, { kind: 'concept' }>;
type Completion = { now: Date; grade: ReviewGrade };

const gradeLabels: Record<ReviewGrade, string> = {
  Again: 'I couldn’t recall it',
  Hard: 'I recalled part of it',
  Good: 'I recalled it',
  Easy: 'I recalled it quickly',
};

/** Recall a concept by typing an accepted answer or comparing it with the model answer. */
export function ConceptReview({
  card,
  initial,
  savedText,
  persist,
  onNext,
  pending,
  focus,
}: {
  card: Extract<Card, { kind: 'concept' }>;
  initial: ConceptDraft;
  savedText: string | undefined;
  persist: SaveDraft<ConceptDraft, Completion>;
  onNext: (at: string) => void;
  pending: boolean;
  focus: boolean;
}) {
  const id = useId();
  const { save, status } = useDraftSave(persist, savedText);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const model = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const initialFocus = useRef(focus);

  useLayoutEffect(() => {
    if (draft.result) result.current?.focus();
    else if (draft.shown) model.current?.focus();
    else if (initialFocus.current) heading.current?.focus();
  }, [draft.result, draft.shown]);

  async function check(action: 'show' | 'mark' | ReviewGrade) {
    if (saving.current || draft.result) return;
    saving.current = true;
    setBusy(true);
    try {
      const now = new Date();
      const elapsed = Math.max(0, now.getTime() - Date.parse(draft.startedAt));
      let completion: Completion | undefined;
      if (action === 'mark' && card.accept) {
        const awarded = Number(matchConcept(draft.answer, card.accept));
        completion = {
          now,
          grade: reviewGrade(
            {
              awarded,
              max: 1,
              steps: [{ stepId: 'recall', awarded }],
            },
            [],
            elapsed,
          ),
        };
      } else if (action !== 'show' && action !== 'mark') {
        completion = { now, grade: action };
      }
      const text = await save({ ...draft, shown: true }, completion);
      if (text) {
        const next = reviewDraft.parse(JSON.parse(text));
        if (next.kind === 'concept') setDraft(next);
      }
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <article
      className={`${styles.item ?? ''} ${reviewStyles.recall ?? ''}`}
      aria-labelledby={id}
    >
      <header className={styles.itemHeader}>
        <h2 id={id} tabIndex={-1} ref={heading}>
          {card.front}
        </h2>
      </header>
      {card.accept && !draft.shown && (
        <form
          className={styles.entry}
          onSubmit={(event) => {
            event.preventDefault();
            void check('mark');
          }}
        >
          <label className={styles.expression}>
            Your answer
            <input
              value={draft.answer}
              readOnly={busy}
              onChange={(event) => {
                const next = { ...draft, answer: event.currentTarget.value };
                setDraft(next);
                void save(next);
              }}
            />
          </label>
          <Button className={styles.submit} type="submit" disabled={busy}>
            Check answer
          </Button>
        </form>
      )}
      {!card.accept && !draft.shown && (
        <Button
          className={styles.submit}
          disabled={busy}
          onClick={() => {
            void check('show');
          }}
        >
          Show answer
        </Button>
      )}
      {draft.shown && (
        <section className={styles.results} aria-labelledby={`${id}-answer`}>
          <h3 id={`${id}-answer`} ref={model} tabIndex={-1}>
            Answer
          </h3>
          <p>{card.back}</p>
          {card.accept && draft.answer && <p>You answered “{draft.answer}”.</p>}
          {draft.result ? (
            <>
              <h3 ref={result} tabIndex={-1}>
                Review saved
              </h3>
              <ReviewFeedback result={draft.result} />
              <Button
                className={styles.submit}
                disabled={pending}
                onClick={() => {
                  if (draft.result) onNext(draft.result.at);
                }}
              >
                Next card
              </Button>
            </>
          ) : (
            <div
              className={styles.tools}
              role="group"
              aria-label="How much did you recall?"
            >
              {reviewGrades.map((grade) => (
                <Button
                  key={grade}
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    void check(grade);
                  }}
                >
                  {gradeLabels[grade]}
                </Button>
              ))}
            </div>
          )}
        </section>
      )}
      <p role="status" className={styles.save}>
        {status}
      </p>
      {status === saveFailed && !draft.shown && (
        <Button
          className={styles.submit}
          variant="secondary"
          onClick={() => {
            void save(draft);
          }}
        >
          Retry autosave
        </Button>
      )}
    </article>
  );
}
