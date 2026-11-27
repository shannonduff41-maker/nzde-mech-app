import { lazy, Suspense, useId } from 'react';

import { HintLadder } from './hint-ladder';
import styles from './practice.module.css';
import { UnitInput } from './unit-input';
import { WorkedSolution } from './worked-solution';
import { TemplateText } from '../lesson/template-text';

import type { AnswerSpec } from '../../content/schema';
import type { CalculatorEntry } from '../../content/schema/calculator';
import type { Response, StepMark } from '../../engine/marking';
import type { Theme } from '../theme';
import type { FocusEvent } from 'react';

const CheckAnswer = lazy(() =>
  import('../lesson/check-answer').then((module) => ({
    default: module.CheckAnswer,
  })),
);

const WritingAnswer = lazy(() =>
  import('../lesson/writing-answer').then((module) => ({
    default: module.WritingAnswer,
  })),
);

const SketchAnswer = lazy(() =>
  import('./sketch-answer').then((module) => ({
    default: module.SketchAnswer,
  })),
);

interface StepCardProps {
  step: { answer: AnswerSpec; marks: number; promptHtml: string };
  diagram?: { component: string; props: Record<string, unknown> } | undefined;
  regions?: { id: string; label: string }[] | undefined;
  index: number;
  response: Response;
  unit: string;
  hints: readonly string[];
  solution: string;
  calc?: CalculatorEntry[] | undefined;
  modelAnswer: string;
  mark?: Omit<StepMark, 'misconceptionId'> | undefined;
  busy: boolean;
  assessment?: boolean | undefined;
  showSolution?: boolean;
  formatMarks?: (marks: number) => string;
  theme: Theme;
  onResponse: (patch: Partial<Response>) => void;
  onUnit: (unit: string) => void;
  onReveal: () => void;
  onFocus: () => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
}

/** Keep the prompt, answer, assistance and step-level marking feedback together. */
export function StepCard({
  step,
  diagram,
  regions,
  index,
  response,
  unit,
  hints,
  solution,
  calc,
  modelAnswer,
  mark,
  busy,
  assessment,
  showSolution,
  formatMarks = String,
  theme,
  onResponse,
  onUnit,
  onReveal,
  onFocus,
  onBlur,
}: StepCardProps) {
  const id = useId();
  const { answer } = step;
  const { raw, usedHints, revealed } = response;
  const setRaw = (next: Response['raw']) => {
    onResponse({ raw: next });
  };
  const stepMarks = formatMarks(step.marks);
  const worked = (
    <WorkedSolution answer={modelAnswer} html={solution} calc={calc} />
  );
  return (
    <section
      className={styles.step}
      aria-labelledby={id}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <header className={styles.stepHeader}>
        <h3 id={id}>Step {index + 1}</h3>
        <span>
          {stepMarks} {stepMarks === '1' ? 'mark' : 'marks'}
        </span>
      </header>
      <fieldset
        className={styles.question}
        disabled={busy || mark !== undefined}
      >
        <legend>
          <TemplateText html={step.promptHtml} />
        </legend>
        {answer.type === 'numeric' || answer.type === 'notation' ? (
          <UnitInput
            value={typeof raw === 'string' ? raw : ''}
            unit={unit}
            units={
              answer.unit === '1'
                ? []
                : [
                    ...new Set([
                      answer.unit,
                      ...(answer.type === 'numeric'
                        ? (answer.acceptUnits ?? [])
                        : []),
                    ]),
                  ]
            }
            onValue={setRaw}
            onUnit={onUnit}
          />
        ) : answer.type === 'self-marked' && assessment ? (
          <label className={styles.entry}>
            Written answer
            <textarea
              rows={4}
              value={typeof raw === 'string' ? raw : ''}
              onChange={(event) => {
                setRaw(event.currentTarget.value);
              }}
            />
          </label>
        ) : answer.type === 'self-marked' && answer.writing ? (
          <Suspense fallback={<p role="status">Loading writing drill…</p>}>
            <WritingAnswer answer={answer} raw={raw} onChange={setRaw} />
          </Suspense>
        ) : answer.type === 'hotspot' ? (
          <div className={styles.entry}>
            {!answer.regions && (
              <p>Select the labels that belong on the diagram.</p>
            )}
            {(regions ?? answer.regions ?? answer.targets).map(
              ({ id, label }) => {
                const selected = Array.isArray(raw) ? raw : [];
                return (
                  <label key={id} className={styles.choice}>
                    <input
                      type="checkbox"
                      checked={selected.includes(id)}
                      onChange={(event) => {
                        setRaw(
                          event.currentTarget.checked
                            ? [...selected, id]
                            : selected.filter((value) => value !== id),
                        );
                      }}
                    />
                    {label}
                  </label>
                );
              },
            )}
          </div>
        ) : answer.type === 'grid-sketch' ? (
          <Suspense fallback={<p role="status">Loading sketch grid…</p>}>
            <SketchAnswer
              raw={raw}
              onChange={setRaw}
              component={diagram?.component}
              props={diagram?.props}
              theme={theme}
            />
          </Suspense>
        ) : (
          <Suspense fallback={<p role="status">Loading answer controls…</p>}>
            <CheckAnswer answer={answer} raw={raw} onChange={setRaw} id={id} />
          </Suspense>
        )}
        {!mark && !assessment && (
          <HintLadder
            hints={hints}
            used={usedHints}
            revealed={revealed}
            solution={worked}
            onHint={() => {
              onResponse({ usedHints: usedHints + 1 });
            }}
            onReveal={onReveal}
          />
        )}
      </fieldset>
      {mark && (
        <div className={styles.mark}>
          <p>
            <strong>
              {formatMarks(mark.awarded)} / {formatMarks(mark.max)} marks
            </strong>
            {mark.outcome === 'misconception' && ' · Misconception'}
          </p>
          {mark.feedback.map((message) => (
            <p key={message}>{message}</p>
          ))}
          <details className={styles.disclosure} open={showSolution}>
            <summary>View worked solution</summary>
            {worked}
          </details>
        </div>
      )}
    </section>
  );
}
