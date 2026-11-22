import { Diagram } from '../diagram';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { Dimension } from '../primitives/dimension';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

const samples = Array.from({ length: 129 }, (_, index) => {
  const t = index / 64;
  return { x: t * 2.8, y: Math.sin(t * 2 * Math.PI) };
});

/** Draw two periods of a sinusoidal voltage and annotate its peak, RMS value and period. */
export function Waveform({
  peak,
  frequency,
  mode,
}: {
  /** Positive peak voltage in V. */
  peak: number;
  /** Frequency in Hz. */
  frequency: number;
  mode: DiagramMode;
}) {
  if (
    ![peak, frequency].every((value) => Number.isFinite(value) && value > 0)
  ) {
    throw new RangeError(
      'A sinusoid needs positive peak voltage and frequency.',
    );
  }
  const rms = 1 / Math.SQRT2;
  const period = 1 / frequency;
  return (
    <Diagram
      title="Sinusoidal AC voltage"
      mode={mode}
      width={500}
      height={295}
      world={{ x: 0, y: -1.45, width: 5.6, height: 2.75 }}
      padding={46}
      description={`Two cycles starting at zero and rising positive. Frequency ${valueText(frequency)} Hz, period ${valueText(period * 1000)} ms, peak voltage ${valueText(peak)} V, negative peak ${valueText(-peak)} V and RMS voltage ${valueText(peak * rms)} V.`}
    >
      <WorldPath
        points={[
          { x: 0, y: 1.16 },
          { x: 0, y: -1.14 },
        ]}
      />
      <Line from={{ x: 0, y: 0 }} to={{ x: 5.6, y: 0 }} />
      <Line from={{ x: 0, y: rms }} to={{ x: 5.6, y: rms }} dashed />
      <Line from={{ x: 0, y: 1 }} to={{ x: 0.7, y: 1 }} dashed />
      <WorldPath points={samples} />
      <Dot at={{ x: 0.7, y: 1 }} />
      <WorldLabel
        at={{ x: 0.7, y: 1 }}
        dy={-14}
        text={`Peak ${valueText(peak)} V`}
      />
      <WorldLabel
        at={{ x: 5.6, y: rms }}
        dx={-14}
        dy={-13}
        text={`RMS ${valueText(peak * rms)} V`}
      />
      <WorldLabel at={{ x: 5.6, y: -1.14 }} dx={-25} dy={14} text="Time (ms)" />
      <WorldLabel at={{ x: 0, y: 0 }} dx={-12} text="0" />
      <Dimension
        from={{ x: 0, y: -1.14 }}
        to={{ x: 2.8, y: -1.14 }}
        offset={-0.22}
        label={{ text: `${valueText(period * 1000)} ms` }}
      />
    </Diagram>
  );
}
