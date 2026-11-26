import { useEffect, useId, useRef, useState } from 'react';
import { z } from 'zod';

import { CheckAnswer } from './check-answer';
import { Figure } from './figure';
import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
import { TemplateText } from './template-text';
import { markItem } from '../../engine/marking';
import { prepareTemplate } from '../../engine/templates/instantiate';
import { renderTemplateText } from '../../engine/templates/text';
import { holdUpdate } from '../../pwa/update-guard';
import { lessonStorage as storage } from '../../storage/lesson';
import { markResult } from '../../storage/lesson-schema';
import { Button } from '../components/button';

import type { Response } from '../../engine/marking';

const draftSchema = z.strictObject({
  index: z.int().nonnegative(),
  answers: z.record(
    z.string(),
    z.union([
      z.string(),
      z.array(z.string()),
      z.record(z.string(), z.json()),
      z.null(),
    ]),
  ),
  hints: z.record(z.string(), z.int().min(0).max(4)),
  result: markResult.optional(),
});
type Draft = z.infer<typeof draftSchema>;
const start: Draft = { index: 0, answers: {}, hints: {} };

/** Resume a seeded inline check and save the draft and its marks on this device. */
export function CheckSession({
  templateId,
  count,
  seed,
}: {
  templateId: string;
  count: number;
  seed: number;
}) {
  const { paper, lesson } = useLesson();
  const id = useId();
  const { id: lessonId } = lesson.frontmatter;
  const template = paper.templates.find(({ id }) => id === templateId);
  const draftId = `lesson-check:${templateId}:${String(template?.revision ?? 1)}:${String(seed)}:${String(count)}`;
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const place = useRef<HTMLHeadingElement>(null);
  const [makeItem] = useState(
    () => template && prepareTemplate(template, 'mathml'),
  );
  const index = draft?.index;
  const [item, setItem] = useState(() => makeItem?.(seed));

  useEffect(() => {
    let active = true;
    void storage
      .getDraft(lessonId, draftId)
      .then((saved) => {
        const value = saved ? draftSchema.parse(JSON.parse(saved.text)) : start;
        if (active) {
          const restored = value.index < count ? value : start;
          setItem(makeItem?.((seed + restored.index) >>> 0));
          setDraft(restored);
        }
      })
      .catch(() => {
        if (active) {
          setDraft(start);
          setError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [lessonId, draftId, count, seed, makeItem]);

  useEffect(() => {
    if (index !== undefined) place.current?.focus();
  }, [index]);

  async function save(next: Draft, recordResult = false) {
    const release = holdUpdate();
    setError(false);
    try {
      const text = JSON.stringify(next);
      if (recordResult && next.result)
        await storage.saveCheck(lessonId, draftId, text, next.result);
      else await storage.saveDraft(lessonId, draftId, text);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      release();
    }
  }

  if (!template || !item) return <p>This check is unavailable.</p>;
  if (!draft) return <p role="status">Opening check…</p>;
  const { result } = draft;
  const values = { ...item.constants, ...item.params, ...item.derived };
  const diagram = template.diagram?.component;

  function change(next: Draft) {
    setDraft(next);
    void save(next);
  }

  async function mark(current: Draft) {
    if (!item || busy || current.result) return;
    setBusy(true);
    try {
      const responses = item.steps.map(
        ({ id: stepId, answerSpec }): Response => {
          const raw = current.answers[stepId] ?? null;
          return {
            stepId,
            raw:
              answerSpec.type === 'order' && Array.isArray(raw)
                ? raw.filter(Boolean)
                : raw,
            usedHints: current.hints[stepId] ?? 0,
            revealed: false,
            ms: 0,
          };
        },
      );
      const next = { ...current, result: markItem(item, responses) };
      if (await save(next, true)) setDraft(next);
    } finally {
      setBusy(false);
    }
  }

  async function nextQuestion(nextIndex: number) {
    if (busy) return;
    setBusy(true);
    const next = { ...start, index: nextIndex };
    if (await save(next)) {
      setItem(makeItem?.((seed + nextIndex) >>> 0));
      setDraft(next);
    }
    setBusy(false);
  }

  return (
    <form
      className={styles.checkForm}
      onSubmit={(event) => {
        event.preventDefault();
        void mark(draft);
      }}
    >
      <h3 className={styles.meta} ref={place} tabIndex={-1}>
        Question {draft.index + 1} of {count}
      </h3>
      <p>
        <TemplateText html={item.stemHtml} />
      </p>
      {diagram && item.diagramProps && (
        <Figure component={diagram} props={item.diagramProps} />
      )}
      {item.steps.map(({ id: stepId, promptHtml, answerSpec }, i) => {
        const hints = template.steps[i]?.hint ?? [];
        const visible = draft.hints[stepId] ?? 0;
        return (
          <fieldset key={stepId} disabled={busy}>
            <legend>
              <TemplateText html={promptHtml} />
            </legend>
            <CheckAnswer
              id={`${id}-${String(i)}`}
              answer={answerSpec}
              raw={draft.answers[stepId] ?? null}
              onChange={(raw) => {
                change({
                  ...draft,
                  result: undefined,
                  answers: { ...draft.answers, [stepId]: raw },
                });
              }}
            />
            {visible > 0 && (
              <ol>
                {hints.slice(0, visible).map((hint) => (
                  <li key={hint}>
                    <TemplateText
                      html={renderTemplateText(hint, values, 'mathml')}
                    />
                  </li>
                ))}
              </ol>
            )}
            {visible < hints.length && (
              <Button
                variant="secondary"
                onClick={() => {
                  change({
                    ...draft,
                    hints: { ...draft.hints, [stepId]: visible + 1 },
                  });
                }}
              >
                {visible ? 'Show another hint' : 'Show hint'}
              </Button>
            )}
          </fieldset>
        );
      })}
      <div className={styles.feedback} role="status">
        {result && (
          <>
            <p>
              <strong>
                {result.awarded} / {result.max} marks
              </strong>
            </p>
            <ul>
              {result.steps.map(({ stepId, feedback }, i) => (
                <li key={stepId}>
                  {result.steps.length > 1 && `Step ${String(i + 1)}. `}
                  {feedback.join(' ')}
                </li>
              ))}
            </ul>
          </>
        )}
        {error && <p>A change could not be saved. Try again to save it.</p>}
      </div>
      <div className={styles.actions}>
        <Button type="submit" aria-disabled={busy || !!result}>
          Mark answer
        </Button>
        {result && draft.index + 1 < count && (
          <Button
            variant="secondary"
            aria-disabled={busy}
            onClick={() => {
              void nextQuestion(draft.index + 1);
            }}
          >
            Next question
          </Button>
        )}
      </div>
    </form>
  );
}
