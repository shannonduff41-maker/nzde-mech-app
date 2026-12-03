import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';

import { loadPracticeTemplate, practicePresentation } from './loader';
import { Button } from '../../ui/components/button';
import { Dialog } from '../../ui/components/dialog';
import { GateNotice } from '../../ui/components/gate-notice';
import { TemplateText } from '../../ui/lesson/template-text';
import { AnswerTable } from '../../ui/practice/answer-table';
import styles from '../../ui/practice/practice.module.css';
import { StepCard } from '../../ui/practice/step-card';
import { saveFailed, useDraftSave } from '../../ui/practice/use-draft-save';

import type { PracticeQuestion } from './loader';
import type { PracticePresentation } from '../../content/practice';
import type { Response } from '../../engine/marking';
import type { PracticeDraft } from '../../storage/practice-schema';
import type { attemptInput } from '../../storage/schema';
import type { SaveDraft } from '../../ui/practice/use-draft-save';
import type { ThemeContext } from '../../ui/theme';
import type { ReactNode } from 'react';
import type { z } from 'zod';

const PracticeSheet = lazy(() =>
  import('../../ui/print/practice-sheet').then(({ PracticeSheet }) => ({
    default: PracticeSheet,
  })),
);
const Calculator = lazy(() =>
  import('../../ui/practice/calculator').then((module) => ({
    default: module.Calculator,
  })),
);
const Figure = lazy(() =>
  import('../../ui/lesson/figure-diagram').then((module) => ({
    default: module.FigureDiagram,
  })),
);

export type QuestionAttempt = z.infer<typeof attemptInput>;

type SessionProps = {
  initial: PracticeQuestion;
  view: PracticePresentation;
  initialDraft: PracticeDraft;
  savedText: string | undefined;
  persist: SaveDraft<PracticeDraft, QuestionAttempt>;
} & (
  | {
      queue: PracticeQuestion[];
      quick?: boolean;
      review?: never;
    }
  | {
      queue?: never;
      quick?: never;
      review: {
        onNext: () => void;
        feedback: ReactNode;
        pending: boolean;
        focus: boolean;
      };
    }
);

/** Start a fresh question with the selected reproducible seed. */
export function startQuestion(
  question: PracticeQuestion,
  seed: number,
): PracticeDraft {
  return {
    templateId: question.template.id,
    seed,
    units: {},
    ...(question.fixIt && { fixIt: question.fixIt.id }),
    responses: [],
    ...(question.access?.ahead ? { ahead: true } : {}),
    ...(question.access?.aheadFrom
      ? { aheadFrom: question.access.aheadFrom }
      : {}),
  };
}

function emptyResponse(stepId: string): Response {
  return { stepId, raw: null, ms: 0, usedHints: 0, revealed: false };
}

function interactionTime() {
  return performance.now();
}

/** Play, resume and mark one seeded item inside the selected practice scope. */
export function PracticeSession({
  initial,
  view,
  initialDraft,
  savedText,
  persist,
  queue,
  quick = false,
  review,
}: SessionProps) {
  const { theme } = useOutletContext<ThemeContext>();
  const { save, status } = useDraftSave(persist, savedText);
  const [question, setQuestion] = useState(initial);
  const [item, setItem] = useState(view);
  const [draft, setDraft] = useState(initialDraft);
  const current = useRef(draft);
  const [pending, setPending] = useState(false);
  const [operationError, setOperationError] = useState('');
  const busy = useRef(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetTrigger = useRef<HTMLButtonElement>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorLoaded, setCalculatorLoaded] = useState(false);
  const clock = useRef<{ stepId: string; at: number } | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const itemHeading = useRef<HTMLHeadingElement>(null);
  const focusQuestion = useRef(review?.focus ?? false);
  const { template } = question;
  const { result } = draft;
  const position =
    queue?.findIndex(
      (entry) =>
        entry.template.id === template.id &&
        entry.fixIt?.id === question.fixIt?.id,
    ) ?? -1;
  const next = queue?.[position + 1];

  useLayoutEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);
  useLayoutEffect(() => {
    if (!result && focusQuestion.current) {
      focusQuestion.current = false;
      itemHeading.current?.focus();
    }
  }, [item, result]);

  function show(value: PracticeDraft) {
    current.current = value;
    setDraft(value);
  }

  function responseFor(stepId: string) {
    return (
      current.current.responses.find((entry) => entry.stepId === stepId) ??
      emptyResponse(stepId)
    );
  }

  function patch(
    stepId: string,
    update: Partial<Response>,
    now: number,
    unit?: string,
  ) {
    const active = clock.current;
    const ms = active?.stepId === stepId ? Math.round(now - active.at) : 0;
    if (active?.stepId === stepId) active.at = now;
    const response = responseFor(stepId);
    const value = current.current;
    return {
      ...value,
      responses: [
        ...value.responses.filter((entry) => entry.stepId !== stepId),
        { ...response, ms: response.ms + ms, ...update },
      ],
      units:
        unit === undefined ? value.units : { ...value.units, [stepId]: unit },
    };
  }

  function edit(stepId: string, update: Partial<Response>, unit?: string) {
    if (busy.current || current.current.result) return;
    const value = patch(stepId, update, interactionTime(), unit);
    show(value);
    void save(value);
  }

  async function commit(operation: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setOperationError('');
    try {
      await operation();
    } catch {
      setOperationError('The question could not be processed. Try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function mark() {
    if (current.current.result) return;
    await commit(async () => {
      const active = clock.current;
      if (active) {
        show(patch(active.stepId, {}, interactionTime()));
        clock.current = null;
      }
      const [
        { instantiate },
        { markItem, calculateMasteryCredit },
        source,
        gates,
      ] = await Promise.all([
        import('../../engine/templates/instantiate'),
        import('../../engine/marking'),
        loadPracticeTemplate(question),
        import('../study-gates').then(({ loadStudyGates }) => loadStudyGates()),
      ]);
      const instance = instantiate(
        source.template,
        current.current.seed,
        'mathml',
      );
      const responses = instance.steps.map(
        ({ id, answerSpec: answer }): Response => {
          const response = responseFor(id);
          const unit = current.current.units[id]?.trim();
          const { raw } = response;
          return {
            ...response,
            raw:
              (answer.type === 'numeric' || answer.type === 'notation') &&
              typeof raw === 'string' &&
              raw.trim() &&
              unit
                ? `${raw.trim()} ${unit}`
                : answer.type === 'order' &&
                    answer.scoring !== 'position' &&
                    Array.isArray(raw)
                  ? raw.filter(Boolean)
                  : raw,
          };
        },
      );
      const result = markItem(instance, responses, {
        markGridSketch: source.generators.markGridSketch,
      });
      const [skillId, ...additionalSkills] = template.skills;
      if (!skillId) throw new Error('The practice template has no skill.');
      const policy = source.paper.shared.mastery;
      const access = gates.questionAccess(template.id, question.gateScope);
      if (access.blocked)
        throw new Error(
          'This question is locked. Reopen practice to see its prerequisites.',
        );
      const credit = (id: string) =>
        calculateMasteryCredit(result, responses, {
          objectivePass: gates.objectiveSkills.has(id),
          ...(policy ? { policy } : {}),
        });
      const masteryCredit = credit(skillId);
      const skillCredits = Object.fromEntries(
        additionalSkills.map((id) => [id, credit(id)]),
      );
      const ahead =
        access.ahead || current.current.ahead || question.access?.ahead;
      const aheadFrom =
        access.aheadFrom ??
        current.current.aheadFrom ??
        question.access?.aheadFrom;
      const tags = {
        ...(ahead ? { ahead: true } : {}),
        ...(aheadFrom ? { aheadFrom } : {}),
      };
      const value = { ...current.current, result, ...tags };
      if (
        await save(value, {
          templateId: instance.templateId,
          seed: instance.seed,
          contentVersion: instance.contentVersion,
          difficulty: instance.difficulty,
          loId: skillId.slice(0, skillId.lastIndexOf('.')),
          skillId,
          additionalSkills,
          responses,
          mark: result,
          masteryCredit,
          ...(additionalSkills.length ? { skillCredits } : {}),
          ...tags,
          timed: false,
          context: review ? 'review' : 'practice',
          at: new Date().toISOString(),
        })
      )
        show(value);
    });
  }

  function advance(target: PracticeQuestion) {
    void commit(async () => {
      const value = startQuestion(
        target,
        target === question
          ? (draft.seed + 1) >>> 0
          : (target.fixIt?.seed ?? (draft.seed + 1) >>> 0),
      );
      const presentation = await practicePresentation(target, value.seed);
      if (await save(value)) {
        focusQuestion.current = true;
        clock.current = null;
        show(value);
        setQuestion(target);
        setItem(presentation);
      }
    });
  }

  return (
    <>
      <article className={styles.item} aria-labelledby="practice-question">
        <header className={styles.itemHeader}>
          <div>
            <p className={styles.meta}>
              {item.steps.length} {item.steps.length === 1 ? 'step' : 'steps'} ·{' '}
              {template.difficulty}
              {question.fixIt && ' · Fix it from your mock'}
            </p>
            <h2 id="practice-question" tabIndex={-1} ref={itemHeading}>
              {template.title}
            </h2>
          </div>
          {template.calculator && (
            <Button
              variant="secondary"
              onClick={() => {
                setCalculatorLoaded(true);
                setCalculatorOpen(true);
              }}
            >
              Calculator
            </Button>
          )}
        </header>
        {!review &&
          question.paper.modules.some(
            ({ id, printPractice }) =>
              printPractice && template.id.startsWith(`${id}.t.`),
          ) && (
            <div className={styles.tools}>
              <Button
                ref={sheetTrigger}
                variant="secondary"
                onClick={() => {
                  setSheetOpen(true);
                }}
              >
                Print / save as PDF
              </Button>
            </div>
          )}
        {sheetOpen && (
          <Suspense fallback={<p role="status">Opening print view…</p>}>
            <PracticeSheet
              paper={`${question.paper.paper.code} · ${question.paper.paper.title}`}
              template={template}
              item={item}
              onClose={() => {
                setSheetOpen(false);
                requestAnimationFrame(() => {
                  sheetTrigger.current?.focus();
                });
              }}
            />
          </Suspense>
        )}
        {question.access?.ahead ? (
          <GateNotice access={question.access} />
        ) : (
          draft.ahead && <p>Recorded as study-ahead work.</p>
        )}
        <p className={styles.stem}>
          <TemplateText html={item.stemHtml} />
        </p>
        {item.diagram && !item.diagramInAnswer && (
          <Suspense fallback={<p role="status">Loading diagram…</p>}>
            <Figure {...item.diagram} mode={theme} />
          </Suspense>
        )}
        {result && (
          <section className={styles.results} aria-labelledby="practice-result">
            <h3 id="practice-result" tabIndex={-1} ref={resultHeading}>
              Results
            </h3>
            <p role="status">
              <strong>
                {result.awarded} / {result.max} marks
              </strong>
            </p>
            {review?.feedback}
            <p>Review each step for feedback and the worked solution.</p>
            <div className={styles.tools}>
              {review ? (
                <Button disabled={review.pending} onClick={review.onNext}>
                  Next card
                </Button>
              ) : (
                <>
                  {!quick && (
                    <Button
                      disabled={pending}
                      onClick={() => {
                        advance(question);
                      }}
                    >
                      Try a similar one
                    </Button>
                  )}
                  {quick && !next && <p>Quick 5 complete.</p>}
                  {next && (
                    <Button
                      variant="secondary"
                      disabled={pending}
                      onClick={() => {
                        advance(next);
                      }}
                    >
                      Next question
                    </Button>
                  )}
                </>
              )}
            </div>
          </section>
        )}
        <form
          className={styles.steps}
          onSubmit={(event) => {
            event.preventDefault();
            void mark();
          }}
        >
          <AnswerTable
            table={item.table}
            steps={template.steps.map((step, index) => {
              const presentation = item.steps[index];
              if (!presentation) return null;
              return {
                id: step.id,
                content: (
                  <StepCard
                    key={`${template.id}:${String(draft.seed)}:${step.id}`}
                    step={{ ...step, promptHtml: presentation.promptHtml }}
                    index={index}
                    seed={draft.seed}
                    tableCell={!!item.table}
                    diagram={item.diagram}
                    answerControl={item.answerControl}
                    solutionDiagram={item.solutionDiagram}
                    response={
                      draft.responses.find(
                        (entry) => entry.stepId === step.id,
                      ) ?? emptyResponse(step.id)
                    }
                    unit={draft.units[step.id] ?? ''}
                    hints={presentation.hints}
                    solution={presentation.solutionHtml}
                    calc={presentation.calc}
                    showSolution={quick}
                    modelAnswer={presentation.modelAnswer}
                    regions={presentation.regions}
                    mark={result?.steps[index]}
                    busy={pending}
                    theme={theme}
                    onResponse={(update) => {
                      edit(step.id, update);
                    }}
                    onUnit={(unit) => {
                      edit(step.id, {}, unit);
                    }}
                    onReveal={() => {
                      void commit(async () => {
                        const value = patch(
                          step.id,
                          { revealed: true },
                          interactionTime(),
                        );
                        if (await save(value)) show(value);
                      });
                    }}
                    onFocus={() => {
                      if (
                        !current.current.result &&
                        clock.current?.stepId !== step.id
                      )
                        clock.current = {
                          stepId: step.id,
                          at: interactionTime(),
                        };
                    }}
                    onBlur={(event) => {
                      if (
                        event.currentTarget.contains(event.relatedTarget) ||
                        clock.current?.stepId !== step.id
                      )
                        return;
                      edit(step.id, {});
                      clock.current = null;
                    }}
                  />
                ),
              };
            })}
          />
          {!result && (
            <Button className={styles.submit} type="submit" disabled={pending}>
              Check answers
            </Button>
          )}
          <p className={styles.save} role="status">
            {operationError || status}
          </p>
          {status === saveFailed && !result && (
            <Button
              variant="secondary"
              onClick={() => {
                void save(current.current);
              }}
            >
              Retry autosave
            </Button>
          )}
        </form>
      </article>
      <Dialog
        title="Scientific calculator"
        open={calculatorOpen}
        onDismiss={() => {
          setCalculatorOpen(false);
        }}
      >
        {calculatorLoaded && (
          <Suspense fallback={<p role="status">Opening calculator…</p>}>
            <Calculator />
          </Suspense>
        )}
      </Dialog>
    </>
  );
}
