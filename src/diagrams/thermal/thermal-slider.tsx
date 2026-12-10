import { useId } from 'react';

import { valueText } from '../drawing';
import styles from './thermal.module.css';

export interface ThermalRange {
  min: number;
  max: number;
  step: number;
}

export function ThermalSlider({
  label,
  unit,
  spokenUnit,
  range,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  spokenUnit: string;
  range: ThermalRange;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className={styles.control}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        aria-valuetext={`${valueText(value)} ${spokenUnit}`}
        onChange={(event) => {
          onChange(event.currentTarget.valueAsNumber);
        }}
      />
      <span aria-hidden="true">
        {valueText(value)} {unit}
      </span>
    </div>
  );
}
