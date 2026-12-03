import { useId } from 'react';

import styles from './studio.module.css';

import type { SelfAssessmentRubric } from '../../content/schema/studio';

/** Select the strongest band supported by the learner’s own evidence. */
export function Rubric({
  rubric,
  value,
  onChange,
  disabled,
}: {
  rubric: SelfAssessmentRubric;
  value: number | undefined;
  onChange: (band: number) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend>Self-assessment band</legend>
      {rubric.bands.map(({ label, minPercent, descriptor }, index) => (
        <label className={styles.band} key={label}>
          <input
            name={name}
            type="radio"
            checked={value === index}
            onChange={() => {
              onChange(index);
            }}
          />
          <span>
            <strong>
              {label} · {minPercent}% and above
            </strong>
            <br />
            {descriptor}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
