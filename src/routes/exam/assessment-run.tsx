import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';

import {
  countedFor,
  hasAnswer,
  pendingRubrics,
  responsesFor,
} from './assessment-data';
import { AssessmentQuestion } from './assessment-question';
import styles from './exam.module.css';
import { FormulaSheetPanel } from './formula-sheet-panel';
import { MiniMockQuestions } from './mini-mock-questions';
import { displayScore, ScoreReport } from './score-report';
import { clockText, Timer } from './timer';
import { useAssessment } from './use-assessment';
import { countQuestions } from '../../engine/exams/assembly';
import { targetFinishes } from '../../engine/exams/clock';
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
  const counted = countedFor(source, draft, prepared);
  const choiceGroup = source.groups.find(({ sections }) =>
    sections.includes(question.section.id),
  );
  const formulaLoader = source.checkpoint ? undefined : source.loadFormulaSheet;
  const targets = targetFinishes(prepared.plan, counted, source.pace ?? 0);
  function target(id: string) {
    if (source.pace === undefined) return undefined;
    const elapsed =
      targets.get(id) ??
      targetFinishes(
        prepared.plan,
        countQuestions(
          prepared.plan,
          source.groups,
          [id, ...session.selected],
          counted,
        ),
        source.pace,
      ).get(id);
    return elapsed === undefined
      ? undefined
      : `Target finish ${clockText(Math.round(elapsed / 1000) * 1000)} into writing`;
  }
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
  const canSubmit = writing && !expired && !pending;
  const questionCount = prepared.questions.length;
  const slotAnswered = new Set(
    prepared.questions
      .filter((entry) =>
        responsesFor(draft, entry).some(({ raw }) => hasAnswer(raw)),
      )
      .map(({ section }) => section.id),
  );
  const unanswered = source.checkpoint
    ? prepared.questions.filter(
        (entry) =>
          !responsesFor(draft, entry).some(({ raw }) => hasAnswer(raw)),
      ).length
    : counted.filter((id) => !slotAnswered.has(id)).length;

  const unreviewed = new Set(
    review
      ? prepared.questions
          .filter(
            (entry) =>
              counted.includes(entry.section.id) &&
              pendingRubrics(draft, entry).some(
                ({ id }) => session.rubric[entry.key]?.[id] === undefined,
              ),
          )
          .map(({ key }) => key)
      : [],
  );
  const navigation = prepared.questions.flatMap((entry, index) =>
    source.checkpoint || entry.part === 0 ? [{ entry, index }] : [],
  );
  const activeSlot = source.checkpoint
    ? session.question
    : prepared.plan.indexOf(question.section);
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
              {navigation.map(({ entry, index }, slot) => {
                const marked = draft.session.itemMarks?.[entry.key];
                const related = source.checkpoint
                  ? [entry]
                  : prepared.questions.filter(
                      ({ section }) => section.id === entry.section.id,
                    );
                const flagged = related.some(({ key }) =>
                  session.flags.includes(key),
                );
                const excluded = !counted.includes(entry.section.id);
                const answered = related.some((part) =>
                  responsesFor(draft, part).some(({ raw }) => hasAnswer(raw)),
                );
                const score = source.checkpoint
                  ? marked && {
                      awarded: (marked.awarded / marked.max) * entry.max,
                      max: entry.max,
                    }
                  : session.report?.questions?.find(
                      ({ id }) => id === entry.section.id,
                    );
                const state =
                  excluded && !running
                    ? 'Excluded'
                    : score
                      ? `${displayScore(score.awarded)} / ${displayScore(score.max)}`
                      : related.some(({ key }) => unreviewed.has(key))
                        ? 'Needs self-marking'
                        : answered
                          ? 'Answered'
                          : 'Unanswered';
                return (
                  <li key={entry.key}>
                    <Button
                      variant="secondary"
                      aria-current={slot === activeSlot ? 'step' : undefined}
                      aria-description={entry.section.title}
                      disabled={pending || expired}
                      onClick={() => {
                        jump(index);
                      }}
                    >
                      <strong>Question {slot + 1}</strong>
                      <span>{state}</span>
                      {flagged && <span>Flagged</span>}
                      {running && target(entry.section.id) && (
                        <span>
                          {target(entry.section.id)}
                          {excluded ? ' if counted' : ''}
                        </span>
                      )}
                      {running && !entry.section.compulsory && (
                        <span>
                          {excluded
                            ? 'Outside current selection'
                            : 'Will count'}
                        </span>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {choiceGroup && (
            <div className={styles.choice}>
              <p>
                Choose any {choiceGroup.chooseN} of{' '}
                {choiceGroup.sections.length}.{' '}
                {counted.includes(question.section.id)
                  ? running
                    ? 'This question will count.'
                    : 'This question counted.'
                  : running
                    ? 'This question is outside the current selection.'
                    : 'This question was excluded.'}
              </p>
              {running && (
                <>
                  <p>
                    Nominations count in the order you add them. Remaining
                    places go to your earliest answers, then to blanks in paper
                    order.
                  </p>
                  <Button
                    variant="secondary"
                    aria-pressed={session.selected.includes(
                      question.section.id,
                    )}
                    disabled={pending || expired}
                    onClick={model.choose}
                  >
                    Count this question
                  </Button>
                  {session.selected.includes(question.section.id) && (
                    <p>
                      Nomination{' '}
                      {session.selected
                        .filter((id) => choiceGroup.sections.includes(id))
                        .indexOf(question.section.id) + 1}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          <AssessmentQuestion
            key={question.key}
            question={question}
            index={activeSlot}
            target={running ? target(question.section.id) : undefined}
            excluded={!counted.includes(question.section.id)}
            mini={!!source.mini}
            showPart={!source.checkpoint && question.partCount > 1}
            draft={draft}
            disabled={!writing || locked || pending}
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
              {source.checkpoint || question.part === 0
                ? 'Previous question'
                : 'Previous part'}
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
              {source.checkpoint || question.part + 1 === question.partCount
                ? 'Next question'
                : 'Next part'}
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
      {submitted && <MiniMockQuestions source={source} />}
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
            : `Return to ${source.checkpoint ? 'module' : 'subject'}`}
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
        {source.groups.length > 0 && (
          <ul>
            {prepared.plan
              .filter(({ compulsory }) => !compulsory)
              .map(({ id, title }) => (
                <li key={id}>
                  {title} · {counted.includes(id) ? 'Will count' : 'Excluded'}
                </li>
              ))}
          </ul>
        )}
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
