import styles from './lesson.module.css';

import type { AnswerSpec } from '../../content/schema';
import type { Response } from '../../engine/marking';
import type { ReactNode } from 'react';

type Raw = Response['raw'];

/** Provide the native input for each response encoding accepted by the marker. */
export function CheckAnswer({
  answer,
  raw,
  onChange,
  id,
}: {
  answer: AnswerSpec;
  raw: Raw;
  onChange: (raw: Raw) => void;
  id: string;
}): ReactNode {
  const selected = Array.isArray(raw) ? raw : [];
  const mapped =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  function options(items: { id: string; text: string }[], multiple: boolean) {
    return items.map(({ id: value, text }) => (
      <label className={styles.option} key={value}>
        <input
          type={multiple ? 'checkbox' : 'radio'}
          name={id}
          checked={multiple ? selected.includes(value) : raw === value}
          onChange={(event) => {
            onChange(
              !multiple
                ? value
                : event.currentTarget.checked
                  ? [...selected, value]
                  : selected.filter((entry) => entry !== value),
            );
          }}
        />
        {text}
      </label>
    ));
  }

  switch (answer.type) {
    case 'numeric':
    case 'notation':
    case 'blank':
      return (
        <label className={styles.field}>
          <span>
            {answer.type === 'blank' || answer.unit === '1'
              ? 'Answer'
              : 'Answer with unit'}
          </span>
          <input
            type="text"
            inputMode={
              answer.type !== 'blank' && answer.unit === '1'
                ? 'decimal'
                : undefined
            }
            autoComplete="off"
            value={typeof raw === 'string' ? raw : ''}
            onChange={(event) => {
              onChange(event.currentTarget.value);
            }}
          />
        </label>
      );
    case 'choice':
      return options(answer.options, answer.multiple);
    case 'self-marked':
      return (
        <>
          <details>
            <summary>Compare with the model answer</summary>
            <p>{answer.modelAnswer}</p>
          </details>
          {answer.rubric?.kind === 'descriptive' && (
            <p>Count up to {answer.rubric.count} valid points.</p>
          )}
          {options(
            answer.keyPoints.map(({ text }, i) => ({ id: String(i), text })),
            true,
          )}
        </>
      );
    case 'match':
      return [...answer.pairs]
        .sort(([a], [b]) => a.localeCompare(b, 'en-NZ'))
        .map(([key]) => {
          const current = mapped[key];
          return (
            <label className={styles.field} key={key}>
              <span>{key}</span>
              <select
                value={typeof current === 'string' ? current : ''}
                onChange={(event) => {
                  const remaining = Object.entries(mapped).filter(
                    ([name]) => name !== key,
                  );
                  const value = event.currentTarget.value;
                  onChange(
                    Object.fromEntries(
                      value ? [...remaining, [key, value]] : remaining,
                    ),
                  );
                }}
              >
                <option value="">Select a match</option>
                {answer.pairs
                  .map(([, label]) => label)
                  .sort((a, b) => a.localeCompare(b, 'en-NZ'))
                  .map((label) => (
                    <option key={label}>{label}</option>
                  ))}
              </select>
            </label>
          );
        });
    case 'order': {
      const choices = [...answer.items].sort((a, b) =>
        a.localeCompare(b, 'en-NZ'),
      );
      return answer.items.map((item, i) => (
        <label className={styles.field} key={item}>
          <span>
            {answer.scoring === 'position' ? 'Field' : 'Position'} {i + 1}
          </span>
          <select
            value={selected[i] ?? ''}
            onChange={(event) => {
              const next = Array.from(
                { length: choices.length },
                (_, index) => selected[index] ?? '',
              );
              next[i] = event.currentTarget.value;
              onChange(next);
            }}
          >
            <option value="">Select an item</option>
            {choices.map((choice) => (
              <option key={choice}>{choice}</option>
            ))}
          </select>
        </label>
      ));
    }
    case 'hotspot':
    case 'grid-sketch':
      return <p>This question needs the practice player.</p>;
  }
  const exhaustive: never = answer;
  return exhaustive;
}
