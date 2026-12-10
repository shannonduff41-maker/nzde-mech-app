import { useId, useState } from 'react';

import { Diagram } from '../diagram';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import styles from './circuit.module.css';
import { DiagramData } from '../mechanics/diagram-data';
import { Dimension } from '../primitives/dimension';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

const samples = Array.from({ length: 129 }, (_, index) => {
  const t = index / 64;
  return { x: t * 2.8, y: Math.sin(t * 2 * Math.PI) };
});

interface Range {
  min: number;
  max: number;
  step: number;
}

/** Sliders for the peak voltage and frequency, with a synced data table. */
export interface WaveformInteraction {
  peak: Range;
  frequency: Range;
}

/** Draw two periods of a sinusoidal voltage and annotate its peak, RMS value and period. */
export function Waveform({
  peak: startPeak,
  frequency: startFrequency,
  mode,
  showResults = true,
  interactive,
}: {
  /** Positive peak voltage in V. */
  peak: number;
  /** Frequency in Hz. */
  frequency: number;
  mode: DiagramMode;
  /** Label the RMS level and the period. Turn off when a question asks for them. */
  showResults?: boolean;
  interactive?: WaveformInteraction;
}) {
  const id = useId();
  const [chosenPeak, setPeak] = useState<number>();
  const [chosenFrequency, setFrequency] = useState<number>();
  const peak = chosenPeak ?? startPeak;
  const frequency = chosenFrequency ?? startFrequency;
  if (
    ![peak, frequency].every((value) => Number.isFinite(value) && value > 0)
  ) {
    throw new RangeError(
      'A sinusoid needs positive peak voltage and frequency.',
    );
  }
  const rms = 1 / Math.SQRT2;
  const period = 1 / frequency;
  const drawing = (
    <Diagram
      title="Sinusoidal AC voltage"
      mode={mode}
      width={500}
      height={295}
      world={{ x: 0, y: -1.45, width: 5.6, height: 2.75 }}
      padding={46}
      description={
        showResults
          ? `Two cycles starting at zero and rising positive. Frequency ${valueText(frequency)} Hz, period ${valueText(period * 1000)} ms, peak voltage ${valueText(peak)} V, negative peak ${valueText(-peak)} V and RMS voltage ${valueText(peak * rms)} V.`
          : `Two cycles starting at zero and rising positive. Peak voltage ${valueText(peak)} V and negative peak ${valueText(-peak)} V. One period is marked T.`
      }
    >
      <WorldPath
        points={[
          { x: 0, y: 1.16 },
          { x: 0, y: -1.14 },
        ]}
      />
      <Line from={{ x: 0, y: 0 }} to={{ x: 5.6, y: 0 }} />
      {showResults && (
        <Line from={{ x: 0, y: rms }} to={{ x: 5.6, y: rms }} dashed />
      )}
      <Line from={{ x: 0, y: 1 }} to={{ x: 0.7, y: 1 }} dashed />
      <WorldPath points={samples} />
      <Dot at={{ x: 0.7, y: 1 }} />
      <WorldLabel
        at={{ x: 0.7, y: 1 }}
        dy={-14}
        text={`Peak ${valueText(peak)} V`}
      />
      {showResults && (
        <WorldLabel
          at={{ x: 5.6, y: rms }}
          dx={-14}
          dy={-13}
          text={`RMS ${valueText(peak * rms)} V`}
        />
      )}
      <WorldLabel at={{ x: 5.6, y: -1.14 }} dx={-25} dy={14} text="Time (ms)" />
      <WorldLabel at={{ x: 0, y: 0 }} dx={-12} text="0" />
      <Dimension
        from={{ x: 0, y: -1.14 }}
        to={{ x: 2.8, y: -1.14 }}
        offset={-0.22}
        label={{
          text: showResults ? `${valueText(period * 1000)} ms` : 'T',
        }}
      />
    </Diagram>
  );
  if (!interactive) return drawing;
  const sliders = [
    {
      key: 'peak',
      label: 'Peak voltage',
      unit: 'V',
      spoken: 'volts',
      value: peak,
      range: interactive.peak,
      set: setPeak,
    },
    {
      key: 'frequency',
      label: 'Frequency',
      unit: 'Hz',
      spoken: 'hertz',
      value: frequency,
      range: interactive.frequency,
      set: setFrequency,
    },
  ];
  return (
    <>
      {drawing}
      {sliders.map(({ key, label, unit, spoken, value, range, set }) => (
        <div className={styles.controls} key={key}>
          <label htmlFor={`${id}-${key}`}>{label}</label>
          <input
            id={`${id}-${key}`}
            className={styles.slider}
            type="range"
            min={range.min}
            max={range.max}
            step={range.step}
            value={value}
            aria-valuetext={`${valueText(value)} ${spoken}`}
            onChange={(event) => {
              set(event.currentTarget.valueAsNumber);
            }}
          />
          <span aria-hidden="true">
            {valueText(value)} {unit}
          </span>
        </div>
      ))}
      <DiagramData
        title="Waveform values"
        columns={['Quantity', 'Value']}
        rows={[
          ['Peak', `${valueText(peak)} V`],
          ['Peak-to-peak', `${valueText(2 * peak)} V`],
          ['RMS', `${valueText(peak * rms)} V`],
          ['Frequency', `${valueText(frequency)} Hz`],
          ['Period', `${valueText(period * 1000)} ms`],
        ]}
      />
    </>
  );
}
