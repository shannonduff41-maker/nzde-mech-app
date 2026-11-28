import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';

import { hasAnswer, pendingRubrics, responsesFor } from './assessment-data';
import { AssessmentQuestion } from './assessment-question';
import styles from './exam.module.css';
import { FormulaSheetPanel } from './formula-sheet-panel';
import { displayScore, ScoreReport } from './score-report';
import { Timer } from './timer';
import { useAssessment } from './use-assessment';
import { Button } from '../../ui/components/button';
import { Dialog } from '../../ui/components/dialog';
import { GateNotice } from '../../ui/components/gate-notice';
import { StudyLink } from '../../ui/components/study-link';
import { saveFailed } from '../../ui/practice/use-draft-save';

import type { PreparedAssessment } from './assessment-data';
import type { AssessmentSource } from './loader';
import type { MdxModule } from '../../content/load';
import type { AssessmentDraft } from '../../storage/assessment';
import type { ThemeContext } from '../../ui/theme';

const Calculator = lazy(() =>
  import('../../ui/practice/calculator').then((module) => ({
    default: module.Calculator,
  })),
);

type Tool = 'calculator' | 'formula' | 'submit';

/** Play an assessment, then review the frozen answers and marked results. */
export function AssessmentRun({
  source,
  draft: initial,
  prepared,
  onRetake,
  starting,
  startError,
}: {
  source: AssessmentSource;
  draft: AssessmentDraft;
  prepared: PreparedAssessment;
  onRetake: () => void;
  starting: boolean;
  startError?: string | undefined;
}) {
  const { theme } = useOutletContext<ThemeContext>();
  const model = useAssessment(source, initial, prepared);
  const { draft, question, clock, running, expired, pending, status } = model;
  const { session } = draft;
  const [tool, setTool] = useState<Tool>();
  const [sheet, setSheet] = useState<MdxModule>();
  const [sheetError, setSheetError] = useState('');
  const [calculatorLoaded, setCalculatorLoaded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const sheetButton = useRef<HTMLButtonElement>(null);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const focusQuestion = useRef(false);
  const writing = running && clock.phase === 'writing';
  const review = draft.phase === 'review';
  const submitted = draft.phase === 'submitted';
  const locked = !running || expired;
  const counted =
    question.section.compulsory ||
    session.selected.includes(question.section.id);
  const formulaLoader = source.checkpoint
    ? undefined
    : source.paper.loadFormulaSheet;
  useLayoutEffect(() => {
    if (focusQuestion.current) {
      focusQuestion.current = false;
      heading.current?.focus();
    }
  }, [session.question]);
  useLayoutEffect(() => {
    if (submitted || review) reportHeading.current?.focus();
  }, [submitted, review]);

  function jump(index: number) {
    if (index === session.question) {
      heading.current?.focus();
      return;
    }
    focusQuestion.current = true;
    model.jump(index);
  }

  async function openFormula() {
    setTool('formula');
    setSheetError('');
    try {
      if (!sheet && formulaLoader) setSheet(await formulaLoader());
    } catch {
      setTool(undefined);
      setSheetError(
        'The formula and data sheet could not be opened. Try again.',
      );
    }
  }

  function closeSheet() {
    setTool(undefined);
    sheetButton.current?.focus();
  }

  const activeSheet = tool === 'formula' && !locked;
  const canSubmit =
    writing &&
    !expired &&
    session.selected.length === source.chooseN &&
    !pending;
  const questionCount = prepared.questions.length;
  const unanswered = prepared.questions.filter(
    (entry) =>
      (entry.section.compulsory ||
        session.selected.includes(entry.section.id)) &&
      !responsesFor(draft, entry).some(({ raw }) => hasAnswer(raw)),
  ).length;

  const unreviewed = new Set(
    review
      ? prepared.questions
          .filter((entry) =>
            pendingRubrics(draft, entry).some(
              ({ id }) => session.rubric[entry.key]?.[id] === undefined,
            ),
          )
          .map(({ key }) => key)
      : [],
  );
  const timer = (
    <Timer
      phase={clock.phase}
      remaining={clock.remaining}
      announcement={model.announcement}
    />
  );
  return (
    <div
      className={styles.run}
      data-closed-assessment={running && source.closedBook ? '' : undefined}
    >
      <header className={styles.heading}>
        <div>
          <p className={styles.label}>{source.title}</p>
          <h1>{source.pageTitle}</h1>
        </div>
      </header>
      {running && <div className={styles.timerBar}>{timer}</div>}
      {source.access.ahead && (
        <GateNotice
          access={source.access}
          settingsLink={!running || !source.closedBook}
        />
      )}
      {running && (
        <>
          <p className={styles.phase}>
            {expired
              ? 'Writing time ended. Submitting your answers…'
              : writing
                ? 'Writing time. You can change your answers until you submit.'
                : 'Reading time. Answer fields unlock when writing time starts.'}
          </p>
          <div className={styles.toolbar}>
            {formulaLoader && (
              <Button
                ref={sheetButton}
                variant="secondary"
                aria-expanded={activeSheet}
                disabled={locked}
                onClick={() => {
                  if (activeSheet) closeSheet();
                  else void openFormula();
                }}
              >
                Formula and data sheet
              </Button>
            )}
            {source.calculator && (
              <Button
                variant="secondary"
                disabled={locked}
                onClick={() => {
                  setCalculatorLoaded(true);
                  setTool('calculator');
                }}
              >
                Calculator
              </Button>
            )}
          </div>
          {activeSheet && !sheet && (
            <p role="status">Opening formula and data sheet…</p>
          )}
          {sheetError && <p role="alert">{sheetError}</p>}
        </>
      )}
      {!running && (
        <div
          className={styles.review}
          ref={reportHeading}
          tabIndex={-1}
          aria-labelledby="assessment-review"
        >
          <h2 id="assessment-review">Review</h2>
          <p role="status">
            {session.autoSubmitted
              ? 'Time expired. Your answers were submitted automatically.'
              : 'Your answers were submitted.'}
          </p>
          {review && (
            <p>
              Compare any written responses with their marking criteria, then
              finish marking.
            </p>
          )}
        </div>
      )}
      {submitted && (
        <ScoreReport
          session={session}
          sectionNames={
            new Map(prepared.plan.map(({ id, title }) => [id, title]))
          }
        />
      )}
      <div
        className={styles.columns}
        data-sheet-open={activeSheet && !!sheet ? '' : undefined}
      >
        <div className={styles.paper}>
          <nav aria-label="Question navigation" className={styles.navigator}>
            <h2>Questions</h2>
            <ol className={styles.grid}>
              {prepared.questions.map((entry, index) => {
                const marked = draft.session.itemMarks?.[entry.key];
                const flagged = session.flags.includes(entry.key);
                const answered = responsesFor(draft, entry).some(({ raw }) =>
                  hasAnswer(raw),
                );
                const state = marked
                  ? `${displayScore((marked.awarded / marked.max) * entry.max)} / ${displayScore(entry.max)}`
                  : unreviewed.has(entry.key)
                    ? 'Needs self-marking'
                    : answered
                      ? 'Answered'
                      : 'Unanswered';
                return (
                  <li key={entry.key}>
                    <Button
                      variant="secondary"
                      aria-current={
                        index === session.question ? 'step' : undefined
                      }
                      aria-description={entry.section.title}
                      disabled={pending || expired}
                      onClick={() => {
                        jump(index);
                      }}
                    >
                      <strong>Question {index + 1}</strong>
                      <span>{state}</span>
                      {flagged && <span>Flagged</span>}
                    </Button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {!question.section.compulsory && (
            <div className={styles.choice}>
              <p>
                {question.section.title} is optional.
                {running
                  ? ` Choose ${String(source.chooseN)} optional sections. ${String(session.selected.length)} selected.`
                  : counted
                    ? ' This section was selected.'
                    : draft.session.itemMarks?.[question.key]
                      ? ' This section counted as blank when time expired.'
                      : ' This section was excluded from marking.'}
              </p>
              {running && (
                <Button
                  variant="secondary"
                  aria-pressed={counted}
                  disabled={
                    pending ||
                    expired ||
                    (!counted && session.selected.length >= source.chooseN)
                  }
                  onClick={model.choose}
                >
                  Choose {question.section.title}
                </Button>
              )}
            </div>
          )}
          <AssessmentQuestion
            key={question.key}
            question={question}
            index={session.question}
            draft={draft}
            disabled={!writing || locked || !counted || pending}
            heading={heading}
            theme={theme}
            grading={pending}
            onEdit={model.edit}
            onJudge={model.judge}
          />
          <div className={styles.toolbar}>
            <Button
              variant="secondary"
              disabled={session.question === 0 || pending || expired}
              onClick={() => {
                jump(session.question - 1);
              }}
            >
              Previous question
            </Button>
            <Button
              variant="secondary"
              disabled={
                session.question + 1 >= questionCount || pending || expired
              }
              onClick={() => {
                jump(session.question + 1);
              }}
            >
              Next question
            </Button>
            {running && (
              <Button
                variant="secondary"
                disabled={pending || expired}
                aria-pressed={session.flags.includes(question.key)}
                onClick={model.flag}
              >
                Flag for review
              </Button>
            )}
          </div>
          {!submitted && (
            <div className={styles.actions}>
              {running && !expired && (
                <Button
                  disabled={!canSubmit}
                  onClick={() => {
                    setTool('submit');
                  }}
                >
                  Submit {source.checkpoint ? 'checkpoint' : 'exam'}
                </Button>
              )}
              {(review || (expired && !pending)) && (
                <Button
                  disabled={pending || unreviewed.size > 0}
                  onClick={() => {
                    void model.submit();
                  }}
                >
                  {pending
                    ? 'Marking…'
                    : review
                      ? 'Finish marking'
                      : 'Retry submission'}
                </Button>
              )}
              <p className={styles.save} role="status">
                {status}
              </p>
              {status === saveFailed && !expired && (
                <Button variant="secondary" onClick={model.retry}>
                  Retry autosave
                </Button>
              )}
            </div>
          )}
        </div>
        {sheet && (
          <FormulaSheetPanel
            Sheet={sheet.default}
            open={activeSheet}
            onClose={closeSheet}
            closedBook={source.closedBook}
            timer={timer}
          />
        )}
      </div>
      <footer className={styles.toolbar}>
        {submitted && (
          <Button onClick={onRetake} disabled={starting}>
            {starting ? 'Preparing questions…' : 'Start another sitting'}
          </Button>
        )}
        {startError && <p role="alert">{startError}</p>}
        <StudyLink to={source.returnTo} status="Study">
          {running
            ? 'Leave sitting'
            : `Return to ${source.checkpoint ? 'module' : 'paper'}`}
        </StudyLink>
      </footer>
      <Dialog
        title="Scientific calculator"
        open={tool === 'calculator' && !locked}
        onDismiss={() => {
          setTool(undefined);
        }}
      >
        {tool === 'calculator' && !locked && timer}
        {calculatorLoaded && (
          <Suspense fallback={<p role="status">Opening calculator…</p>}>
            <Calculator />
          </Suspense>
        )}
      </Dialog>
      <Dialog
        title="Submit answers?"
        open={tool === 'submit' && !locked}
        onDismiss={() => {
          setTool(undefined);
        }}
      >
        {tool === 'submit' && !locked && timer}
        <p>
          {unanswered > 0
            ? `${String(unanswered)} ${unanswered === 1 ? 'question is' : 'questions are'} unanswered. `
            : ''}
          Submitting ends writing time and locks your answers.
        </p>
        <Button
          disabled={!canSubmit}
          onClick={() => {
            setTool(undefined);
            void model.submit();
          }}
        >
          Confirm submission
        </Button>
      </Dialog>
    </div>
  );
}
