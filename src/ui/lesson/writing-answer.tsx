import styles from './lesson.module.css';
import { emailChecks } from '../../engine/marking/email-checks';
import { Button } from '../components/button';

import type { AnswerSpec } from '../../content/schema';
import type { Response } from '../../engine/marking';

type Writing = Extract<AnswerSpec, { type: 'self-marked' }>;

/** Save a fictional draft and its self-assessment in the existing practice response. */
export function WritingAnswer({
  answer,
  raw,
  onChange,
}: {
  answer: Writing;
  raw: Response['raw'];
  onChange: (raw: Response['raw']) => void;
}) {
  const record =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const draft = typeof record.draft === 'string' ? record.draft : '';
  const comparing = record.comparing === true;
  const ticks = Array.isArray(record.ticks) ? record.ticks : [];
  return (
    <div className={styles.writing}>
      <p>
        Practise here using the fictional case. Write your real assessment
        yourself.
      </p>
      <label className={styles.field}>
        <span>Practice draft</span>
        <textarea
          rows={8}
          value={draft}
          onChange={(event) => {
            onChange({
              draft: event.currentTarget.value,
              comparing: false,
              ticks: [],
            });
          }}
        />
      </label>
      {answer.writing?.email && (
        <details>
          <summary>Check email structure</summary>
          <p>
            These checks look for common wording and layout. Judge meaning and
            tone against the checklist.
          </p>
          <ul>
            {emailChecks(draft, answer.writing.email).map(({ label, pass }) => (
              <li key={label}>
                {label} · {pass ? 'Found' : 'Check'}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!comparing ? (
        <Button
          type="button"
          variant="secondary"
          className={styles.writingAction}
          disabled={!draft.trim()}
          onClick={() => {
            onChange({ draft, comparing: true, ticks: [] });
          }}
        >
          Compare my draft
        </Button>
      ) : (
        <>
          <p className={styles.writingModel}>{answer.modelAnswer}</p>
          <p>Tick each point your draft covers.</p>
          {answer.keyPoints.map(({ text }, index) => {
            const value = String(index);
            return (
              <label className={styles.option} key={text}>
                <input
                  type="checkbox"
                  checked={ticks.includes(value)}
                  onChange={(event) => {
                    onChange({
                      draft,
                      comparing,
                      ticks: event.currentTarget.checked
                        ? [...ticks, value]
                        : ticks.filter((tick) => tick !== value),
                    });
                  }}
                />
                {text}
              </label>
            );
          })}
        </>
      )}
    </div>
  );
}
