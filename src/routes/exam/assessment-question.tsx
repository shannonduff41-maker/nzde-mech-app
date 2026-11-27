import { lazy, Suspense } from 'react';

import { emptyResponse, pendingRubrics, responsesFor } from './assessment-data';
import styles from './exam.module.css';
import { displayScore } from './score-report';
import { Button } from '../../ui/components/button';
import { CheckAnswer } from '../../ui/lesson/check-answer';
import { TemplateText } from '../../ui/lesson/template-text';
import { StepCard } from '../../ui/practice/step-card';

import type { AssessmentQuestion as Question } from './assessment-data';
import type { Response } from '../../engine/marking';
import type { AssessmentDraft } from '../../storage/assessment';
import type { Theme } from '../../ui/theme';
import type { Ref } from 'react';

const Figure = lazy(() =>
  import('../../ui/lesson/figure-diagram').then((module) => ({
    default: module.FigureDiagram,
  })),
);

function noAction() {
  return undefined;
}

/** Render every assessment answer type with the shared question player. */
export function AssessmentQuestion({
  question,
  draft,
  index,
  disabled,
  grading,
  heading,
  theme,
  onEdit,
  onJudge,
}: {
  question: Question;
  draft: AssessmentDraft;
  index: number;
  disabled: boolean;
  grading: boolean;
  heading: Ref<HTMLHeadingElement>;
  theme: Theme;
  onEdit: (stepId: string, patch: Partial<Response>, unit?: string) => void;
  onJudge: (stepId: string, points: string[]) => void;
}) {
  const { presentation, template, key, max } = question;
  const mark = draft.session.itemMarks?.[key];
  const nativeMax = question.item.steps.reduce(
    (sum, step) => sum + step.marks,
    0,
  );
  const responses = responsesFor(draft, question);
  const rubrics =
    draft.phase === 'review' ? pendingRubrics(draft, question) : [];
  const hasUnits =
    question.section.compulsory ||
    draft.session.selected.includes(question.section.id);
  return (
    <article className={styles.question} aria-labelledby="assessment-question">
      <header>
        <p className={styles.label}>
          {question.section.title} · {displayScore(max)}{' '}
          {max === 1 ? 'mark' : 'marks'}
        </p>
        <h2 id="assessment-question" tabIndex={-1} ref={heading}>
          Question {index + 1}. {template.title}
        </h2>
      </header>
      <p>
        <TemplateText html={presentation.stemHtml} />
      </p>
      {presentation.diagram && !presentation.diagramInAnswer && (
        <Suspense fallback={<p role="status">Loading diagram…</p>}>
          <Figure {...presentation.diagram} mode={theme} />
        </Suspense>
      )}
      {mark && (
        <p>
          <strong>
            {displayScore((mark.awarded / mark.max) * max)} /{' '}
            {displayScore(max)} marks for this question
          </strong>
        </p>
      )}
      {template.steps.map((step, stepIndex) => {
        const view = presentation.steps[stepIndex];
        if (!view) return null;
        const rubric = rubrics.find(({ id }) => id === step.id);
        return (
          <div key={step.id} className={styles.part}>
            <StepCard
              assessment
              formatMarks={(marks) => displayScore((marks / nativeMax) * max)}
              step={{ ...step, promptHtml: view.promptHtml }}
              index={stepIndex}
              diagram={presentation.diagram}
              answerControl={presentation.answerControl}
              solutionDiagram={presentation.solutionDiagram}
              response={
                responses.find(({ stepId }) => stepId === step.id) ??
                emptyResponse(step.id)
              }
              unit={hasUnits ? (draft.session.units[key]?.[step.id] ?? '') : ''}
              hints={[]}
              solution={view.solutionHtml}
              calc={view.calc}
              modelAnswer={view.modelAnswer}
              regions={view.regions}
              mark={mark?.steps[stepIndex]}
              busy={disabled}
              theme={theme}
              onResponse={(patch) => {
                onEdit(step.id, patch);
              }}
              onUnit={(unit) => {
                onEdit(step.id, {}, unit);
              }}
              onReveal={noAction}
              onFocus={noAction}
              onBlur={noAction}
            />
            {rubric && (
              <fieldset className={styles.rubric} disabled={grading}>
                <legend>Self-mark step {stepIndex + 1}</legend>
                <p>Tick each key point that appears in your written answer.</p>
                <CheckAnswer
                  answer={rubric.answerSpec}
                  raw={draft.session.rubric[key]?.[step.id] ?? []}
                  onChange={(raw) => {
                    if (Array.isArray(raw)) onJudge(step.id, raw);
                  }}
                  id={`rubric-${key}-${step.id}`}
                />
                {draft.session.rubric[key]?.[step.id] === undefined && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      onJudge(step.id, []);
                    }}
                  >
                    Record no key points
                  </Button>
                )}
              </fieldset>
            )}
          </div>
        );
      })}
    </article>
  );
}
