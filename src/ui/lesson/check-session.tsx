import { useEffect, useId, useRef, useState } from 'react';
import { z } from 'zod';

import { CheckAnswer } from './check-answer';
import { Figure } from './figure';
import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
import { TemplateText } from './template-text';
import { loadExamplePaper, loadPaper } from '../../content/load';
import { bindGenerator } from '../../engine/generators';
import { calculateMasteryCredit, markItem } from '../../engine/marking';
import { choiceOrder } from '../../engine/templates/choice-order';
import { prepareTemplate } from '../../engine/templates/instantiate';
import { renderTemplateText } from '../../engine/templates/text';
import { holdUpdate } from '../../pwa/update-guard';
import { loadStudyGates } from '../../routes/study-gates';
import { markResult } from '../../storage/lesson-schema';
import { studyRepositories } from '../../storage/repositories';
import { Button } from '../components/button';
import { HintText } from '../practice/hint-text';

import type { SharedContent } from '../../content/load';
import type { Response } from '../../engine/marking';
import type {
  ItemInstance,
  RuntimeQuestionTemplate,
} from '../../engine/templates/instantiate';

const draftSchema = z.strictObject({
  index: z.int().nonnegative(),
  retry: z.int().nonnegative().optional(),
  revealed: z.literal(true).optional(),
  answers: z.record(
    z.string(),
    z.union([
      z.string(),
      z.array(z.string()),
      z.record(z.string(), z.json()),
      z.null(),
    ]),
  ),
  optionOrders: z.record(z.string(), z.array(z.string())).optional(),
  hints: z.record(z.string(), z.int().min(0).max(4)),
  result: markResult.optional(),
});
type Draft = z.infer<typeof draftSchema>;
const storage = studyRepositories.lesson;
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
  const [source, setSource] = useState<{
    template: RuntimeQuestionTemplate;
    draftId: string;
    policy: SharedContent['mastery'];
  }>();
  const code = paper.paper.code;
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const place = useRef<HTMLHeadingElement>(null);
  const [makeItem, setMakeItem] =
    useState<ReturnType<typeof prepareTemplate>>();
  const index = draft?.index;
  const retry = draft?.retry;
  const [item, setItem] = useState<ItemInstance>();

  useEffect(() => {
    let active = true;
    async function open() {
      const full = (await loadPaper(code)) ?? (await loadExamplePaper(code));
      const authored = full?.templates.find(({ id }) => id === templateId);
      if (!full || !authored) throw new Error('This check has no template.');
      const draftId = `lesson-check:${templateId}:${String(authored.revision)}:${String(seed)}:${String(count)}`;
      const [{ value, failed }, template] = await Promise.all([
        storage
          .getDraft(lessonId, draftId)
          .then((saved) => ({
            value: saved ? draftSchema.parse(JSON.parse(saved.text)) : start,
            failed: false,
          }))
          .catch(() => ({ value: start, failed: true })),
        authored.generator
          ? full
              .loadGenerators()
              .then((registry) => bindGenerator(authored, registry))
          : authored,
      ]);
      if (!active) return;
      const restored = value.index < count ? value : start;
      const create = prepareTemplate(template, 'mathml');
      setSource({ template, draftId, policy: full.shared.mastery });
      setItem(
        create((seed + restored.index + count * (restored.retry ?? 0)) >>> 0),
      );
      setMakeItem(() => create);
      setDraft(restored);
      setError(failed);
    }
    void open().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
    };
  }, [code, templateId, lessonId, count, seed]);

  useEffect(() => {
    if (index !== undefined) place.current?.focus();
  }, [index, retry]);

  async function save(next: Draft) {
    if (!source) return false;
    const release = holdUpdate();
    setError(false);
    try {
      const text = JSON.stringify(next);
      await storage.saveDraft(lessonId, source.draftId, text);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      release();
    }
  }

  if (!item && error) return <p>This check is unavailable.</p>;
  if (!source || !item || !draft) return <p role="status">Opening check…</p>;
  const { template, draftId, policy } = source;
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
    setError(false);
    const release = holdUpdate();
    try {
      const responses = item.steps.map(
        ({ id: stepId, answerSpec }, index): Response => {
          const raw = current.answers[stepId] ?? null;
          const usedHints = current.hints[stepId] ?? 0;
          const lastHint = template.steps[index]?.hint[usedHints - 1];
          return {
            stepId,
            raw:
              answerSpec.type === 'order' &&
              answerSpec.scoring !== 'position' &&
              Array.isArray(raw)
                ? raw.filter(Boolean)
                : raw,
            ...(current.optionOrders?.[stepId] && {
              optionOrder: current.optionOrders[stepId],
            }),
            usedHints,
            revealed:
              current.revealed === true ||
              (lastHint !== undefined && typeof lastHint !== 'string'),
            ms: 0,
          };
        },
      );
      const now = new Date();
      const gates = await loadStudyGates(now);
      const access = gates.questionAccess(templateId, lessonId);
      const [skillId, ...additionalSkills] = template.skills;
      if (!skillId || access.blocked) throw new Error('This check is locked.');
      const result = markItem(item, responses);
      const credit = (id: string) =>
        calculateMasteryCredit(result, responses, {
          objectivePass: gates.objectiveSkills.has(id),
          ...(policy ? { policy } : {}),
        });
      const next = { ...current, result };
      await storage.submitCheck(
        lessonId,
        draftId,
        JSON.stringify(current),
        JSON.stringify(next),
        {
          templateId,
          seed: item.seed,
          contentVersion: item.contentVersion,
          loId: skillId.slice(0, skillId.lastIndexOf('.')),
          skillId,
          additionalSkills,
          difficulty: item.difficulty,
          responses,
          mark: result,
          masteryCredit: credit(skillId),
          ...(additionalSkills.length
            ? {
                skillCredits: Object.fromEntries(
                  additionalSkills.map((id) => [id, credit(id)]),
                ),
              }
            : {}),
          ...(access.ahead ? { ahead: true } : {}),
          ...(access.aheadFrom ? { aheadFrom: access.aheadFrom } : {}),
          timed: false,
          context: 'practice',
          at: now.toISOString(),
        },
      );
      setDraft(next);
    } catch {
      setError(true);
    } finally {
      release();
      setBusy(false);
    }
  }

  async function nextQuestion(nextIndex: number, retryCount = 0) {
    if (busy) return;
    setBusy(true);
    const next = { ...start, index: nextIndex, retry: retryCount };
    if (await save(next)) {
      setItem(makeItem?.((seed + nextIndex + count * retryCount) >>> 0));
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
      {item.generated?.diagram ? (
        <Figure
          component={item.generated.diagram.component}
          props={item.generated.diagram.props}
        />
      ) : diagram && item.diagramProps ? (
        <Figure component={diagram} props={item.diagramProps} />
      ) : null}
      {item.steps.map(({ id: stepId, promptHtml, answerSpec }, i) => {
        const order =
          answerSpec.type === 'choice'
            ? choiceOrder(answerSpec, item.seed, draft.optionOrders?.[stepId])
            : undefined;
        const answer =
          answerSpec.type === 'choice' && order
            ? { ...answerSpec, options: order }
            : answerSpec;
        const hints = template.steps[i]?.hint ?? [];
        const visible = draft.hints[stepId] ?? 0;
        const nextHint = hints[visible];
        return (
          <fieldset key={stepId} disabled={busy}>
            <legend>
              <TemplateText html={promptHtml} />
            </legend>
            <CheckAnswer
              id={`${id}-${String(i)}`}
              answer={answer}
              raw={draft.answers[stepId] ?? null}
              onChange={(raw) => {
                change({
                  ...draft,
                  result: undefined,
                  answers: { ...draft.answers, [stepId]: raw },
                  ...(order && {
                    optionOrders: {
                      ...draft.optionOrders,
                      [stepId]: order.map(({ id }) => id),
                    },
                  }),
                });
              }}
            />
            {visible > 0 && (
              <ol>
                {hints.slice(0, visible).map((hint) => {
                  const text = typeof hint === 'string' ? hint : hint.text;
                  return (
                    <li key={text}>
                      <HintText
                        html={renderTemplateText(text, values, 'mathml')}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
            {!result && nextHint !== undefined && (
              <Button
                variant="secondary"
                onClick={() => {
                  change({
                    ...draft,
                    hints: { ...draft.hints, [stepId]: visible + 1 },
                  });
                }}
              >
                {typeof nextHint !== 'string'
                  ? 'Reveal this answer (does not count towards mastery)'
                  : visible
                    ? 'Show another hint'
                    : 'Show hint'}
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
      {draft.revealed ? (
        <ol aria-label="Worked solution">
          {template.steps.map(({ id, workedSolution }) => (
            <li key={id}>
              <TemplateText
                html={renderTemplateText(workedSolution, values, 'mathml')}
              />
            </li>
          ))}
        </ol>
      ) : (
        result && (
          <div className={styles.actions}>
            <Button
              variant="secondary"
              onClick={() => {
                change({ ...draft, revealed: true });
              }}
            >
              View worked solution
            </Button>
          </div>
        )
      )}
      <div className={styles.actions}>
        <Button type="submit" aria-disabled={busy || !!result}>
          Mark answer
        </Button>
        {result && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              void nextQuestion(draft.index, (draft.retry ?? 0) + 1);
            }}
          >
            Try a similar question
          </Button>
        )}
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
