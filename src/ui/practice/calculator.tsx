import { useLayoutEffect, useRef, useState } from 'react';

import styles from './practice.module.css';
import {
  calculatorEntry,
  calculatorRegisterNames,
  calculatorDisplay,
  calculatorMemory,
} from '../../engine/calculator';
import { Button } from '../components/button';

import type {
  AngleMode,
  CalculatorNotation,
  MemoryKey,
  Register,
} from '../../engine/calculator';

const keys: [label: string, insert: string, description?: string][] = [
  ['sin', 'sin('],
  ['cos', 'cos('],
  ['tan', 'tan('],
  ['π', 'pi', 'Pi'],
  ['e', 'e', 'Euler’s number'],
  ['sin⁻¹', 'asin(', 'Inverse sine'],
  ['cos⁻¹', 'acos(', 'Inverse cosine'],
  ['tan⁻¹', 'atan(', 'Inverse tangent'],
  ['(', '('],
  [')', ')'],
  ['√', 'sqrt(', 'Square root'],
  ['ⁿ√', 'root(', 'Root, enter value then degree'],
  ['log', 'log(', 'Base-ten logarithm'],
  ['ln', 'ln(', 'Natural logarithm'],
  ['eˣ', 'exp(', 'Exponential function'],
  ['7', '7'],
  ['8', '8'],
  ['9', '9'],
  ['÷', '/'],
  ['x²', '²', 'Square'],
  ['x⁻¹', '⁻¹', 'Reciprocal'],
  ['4', '4'],
  ['5', '5'],
  ['6', '6'],
  ['×', '*'],
  ['xʸ', '^', 'Raise to a power'],
  ['1', '1'],
  ['2', '2'],
  ['3', '3'],
  ['−', '-'],
  ['EXP', 'e', 'Enter a power-of-ten exponent'],
  ['0', '0'],
  ['.', '.'],
  [',', ','],
  ['+', '+'],
  ['ANS', 'ANS', 'Previous answer'],
];

interface Calculation {
  formula: string;
  angle: AngleMode;
  value: number;
}

/** A keyboard-operable scalar scientific calculator with independent ANS and memory. */
export function Calculator() {
  const expressionField = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const [formula, setFormula] = useState('');
  const [angle, setAngle] = useState<AngleMode>('deg');
  const [notation, setNotation] = useState<CalculatorNotation>('norm-1');
  const [figures, setFigures] = useState(10);
  const [ans, setAns] = useState<number>();
  const [memory, setMemory] = useState(0);
  const [variables, setVariables] = useState<Partial<Record<Register, number>>>(
    {},
  );
  const [register, setRegister] = useState<Register>('A');
  const [history, setHistory] = useState<Calculation[]>([]);
  const [error, setError] = useState('');
  const [calculated, setCalculated] = useState(false);

  useLayoutEffect(() => {
    if (caret.current === null) return;
    expressionField.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [formula]);

  function change(text: string) {
    setFormula(text);
    setCalculated(false);
    setError('');
  }

  function insert(text: string) {
    const field = expressionField.current;
    if (!field) return;
    if (calculated) {
      const next = /^[+*/^²⁻-]/u.test(text) ? `ANS${text}` : text;
      caret.current = next.length;
      change(next);
      return;
    }
    const start = field.selectionStart ?? formula.length;
    const end = field.selectionEnd ?? start;
    const deletion =
      text === '' && start === end ? Math.max(0, start - 1) : start;
    caret.current = deletion + text.length;
    change(`${formula.slice(0, deletion)}${text}${formula.slice(end)}`);
  }

  function record(value: number) {
    setAns(value);
    setCalculated(true);
    setHistory([{ formula, angle, value }, ...history.slice(0, 11)]);
  }

  function evaluate(input: string) {
    return calculatorEntry(input, angle, { ans: ans ?? 0, memory, variables });
  }

  function equals(input: string) {
    try {
      const next = evaluate(input);
      record(next.ans);
      setVariables(next.variables);
      setMemory(next.memory);
      setError('');
    } catch {
      setError(
        'Check the expression and angle mode. The result must be a real number in range.',
      );
    }
  }

  function updateMemory(key: MemoryKey) {
    let value = ans ?? 0;
    const enter = key !== 'clear' && !calculated && formula.trim() !== '';
    if (enter) {
      try {
        value = evaluate(formula).ans;
      } catch {
        setError(
          'Check the expression and angle mode. The result must be a real number in range.',
        );
        return;
      }
    }
    try {
      setMemory(calculatorMemory(key, memory, value));
      if (enter) record(value);
      setError('');
    } catch {
      setError('The memory value is out of range.');
    }
  }

  return (
    <form
      className={styles.calculator}
      onSubmit={(event) => {
        event.preventDefault();
        equals(formula);
      }}
    >
      <div className={styles.tools}>
        <label className={styles.setting}>
          Angle
          <select
            value={angle}
            onChange={(event) => {
              setAngle(event.currentTarget.value === 'rad' ? 'rad' : 'deg');
            }}
          >
            <option value="deg">Degrees</option>
            <option value="rad">Radians</option>
          </select>
        </label>
        <label className={styles.setting}>
          Display
          <select
            value={notation}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (
                value === 'norm-1' ||
                value === 'norm-2' ||
                value === 'scientific' ||
                value === 'engineering'
              )
                setNotation(value);
            }}
          >
            <option value="norm-1">Norm 1</option>
            <option value="norm-2">Norm 2</option>
            <option value="scientific">Scientific</option>
            <option value="engineering">Engineering (ENG)</option>
          </select>
        </label>
        {notation === 'scientific' && (
          <label className={styles.setting}>
            Significant figures
            <select
              value={figures}
              onChange={(event) => {
                setFigures(Number(event.currentTarget.value));
              }}
            >
              {Array.from({ length: 10 }, (_, index) => (
                <option key={index}>{index + 1}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className={styles.expression}>
        Expression
        <input
          ref={expressionField}
          value={formula}
          maxLength={256}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          onChange={(event) => {
            change(event.currentTarget.value);
          }}
        />
      </label>
      <output className={styles.display} aria-label="Calculator result">
        {error ||
          (ans !== undefined ? calculatorDisplay(ans, notation, figures) : '0')}
      </output>
      <div
        className={styles.keypad}
        aria-label="Calculator keypad"
        role="group"
      >
        {keys.map(([label, value, description]) => (
          <Button
            key={label}
            variant="secondary"
            aria-label={description ? `${label} ${description}` : undefined}
            onClick={() => {
              insert(value);
            }}
          >
            {label}
          </Button>
        ))}
        <Button
          variant="secondary"
          aria-label="AC Clear expression"
          onClick={() => {
            change('');
          }}
        >
          AC
        </Button>
        <Button
          variant="secondary"
          aria-label="DEL Delete character"
          onClick={() => {
            insert('');
          }}
        >
          DEL
        </Button>
        <Button
          variant="secondary"
          aria-label="MR Recall memory"
          onClick={() => {
            insert('M');
          }}
        >
          MR
        </Button>
        <Button
          type="submit"
          aria-label="= Calculate"
          className={styles.equals}
        >
          =
        </Button>
      </div>
      <div className={styles.tools} aria-label="Calculator memory" role="group">
        <Button
          variant="secondary"
          aria-label="MS Store answer in memory"
          onClick={() => {
            updateMemory('store');
          }}
        >
          MS
        </Button>
        <Button
          variant="secondary"
          aria-label="M+ Add answer to memory"
          onClick={() => {
            updateMemory('add');
          }}
        >
          M+
        </Button>
        <Button
          variant="secondary"
          aria-label="M− Subtract answer from memory"
          onClick={() => {
            updateMemory('subtract');
          }}
        >
          M−
        </Button>
        <Button
          variant="secondary"
          aria-label="MC Clear memory"
          onClick={() => {
            updateMemory('clear');
          }}
        >
          MC
        </Button>
        <p className={styles.register} role="status">
          M = {calculatorDisplay(memory)}
        </p>
      </div>
      <div
        className={styles.tools}
        aria-label="Calculator registers"
        role="group"
      >
        <label className={styles.setting}>
          Register
          <select
            value={register}
            onChange={(event) => {
              const value = calculatorRegisterNames.find(
                (name) => name === event.currentTarget.value,
              );
              if (value) setRegister(value);
            }}
          >
            {calculatorRegisterNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <Button
          variant="secondary"
          onClick={() => {
            const value = calculated || !formula.trim() ? 'ANS' : formula;
            equals(`${value} STO ${register}`);
          }}
        >
          STO
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            insert(`RCL ${register}`);
          }}
        >
          RCL
        </Button>
      </div>
      {history.length > 0 && (
        <details className={styles.disclosure}>
          <summary>Calculation history</summary>
          <ol className={styles.history}>
            {history.map(({ formula, angle, value }, index) => (
              <li key={index}>
                <span>
                  {formula} · {angle}
                  <br />
                  {calculatorDisplay(value, notation, figures)}
                </span>
                <Button
                  variant="secondary"
                  aria-label={`Use result of ${formula}`}
                  onClick={() => {
                    change(String(value));
                  }}
                >
                  Use result
                </Button>
              </li>
            ))}
          </ol>
        </details>
      )}
    </form>
  );
}
