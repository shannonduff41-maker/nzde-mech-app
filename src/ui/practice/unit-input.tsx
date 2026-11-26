import { useRef } from 'react';

import styles from './practice.module.css';
import { Button } from '../components/button';

interface UnitInputProps {
  value: string;
  unit: string;
  units: readonly string[];
  onValue: (value: string) => void;
  onUnit: (value: string) => void;
}

/** Separate the numeric keyboard from unit entry while keeping both editable. */
export function UnitInput({
  value,
  unit,
  units,
  onValue,
  onUnit,
}: UnitInputProps) {
  const numberField = useRef<HTMLInputElement>(null);
  const unitField = useRef<HTMLInputElement>(null);

  function insert(
    field: HTMLInputElement | null,
    value: string,
    change: (value: string) => void,
  ) {
    if (!field) return;
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    field.setRangeText(value, start, end, 'end');
    change(field.value);
  }

  return (
    <div className={styles.entry}>
      <div className={styles.fieldRow}>
        <label>
          Answer
          <input
            ref={numberField}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(event) => {
              onValue(event.currentTarget.value);
            }}
          />
        </label>
        {units.length > 0 && (
          <label>
            Unit
            <input
              ref={unitField}
              value={unit}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(event) => {
                onUnit(event.currentTarget.value);
              }}
            />
          </label>
        )}
      </div>
      <div className={styles.tools}>
        <Button
          variant="secondary"
          aria-label="− Insert minus sign"
          onClick={() => {
            insert(numberField.current, '-', onValue);
          }}
        >
          −
        </Button>
        <Button
          variant="secondary"
          aria-label="×10ⁿ Insert power of ten exponent"
          onClick={() => {
            insert(numberField.current, 'e', onValue);
          }}
        >
          ×10ⁿ
        </Button>
        {units.length > 0 && (
          <>
            <select
              aria-label="Choose a unit"
              value=""
              onChange={(event) => {
                onUnit(event.currentTarget.value);
              }}
            >
              <option value="" disabled>
                Choose unit
              </option>
              {units.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              aria-label="x² Insert squared unit exponent"
              onClick={() => {
                insert(unitField.current, '²', onUnit);
              }}
            >
              x²
            </Button>
            <Button
              variant="secondary"
              aria-label="x³ Insert cubed unit exponent"
              onClick={() => {
                insert(unitField.current, '³', onUnit);
              }}
            >
              x³
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
