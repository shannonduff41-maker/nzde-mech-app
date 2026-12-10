import { useId, useState } from 'react';

import { Diagram } from '../diagram';
import { WorldLabel, valueText } from '../drawing';
import styles from './circuit.module.css';
import { DiagramData } from '../mechanics/diagram-data';
import { ForceArrow } from '../primitives/force-arrow';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

const stages = [
  { name: 'Generation', note: 'Power station' },
  { name: 'Step-up transformer', note: 'Raises AC voltage' },
  { name: 'Transmission', note: 'Example: 220 kV' },
  { name: 'Step-down transformer', note: 'Lowers AC voltage' },
  { name: 'Local distribution', note: 'To customers' },
];

interface LineModel {
  /** Receiving-end active power in MW at unity power factor. */
  power: number;
  /** Total resistance of both conductors in ohms. */
  resistance: number;
  /** Receiving-end RMS voltages in kV. The minimum is the comparison point. */
  voltage: { min: number; max: number; step: number; initial: number };
}

/** Trace a representative NZ AC supply path from generation through to distribution. */
export function GridTransmission({
  mode,
  interactive,
}: {
  mode: DiagramMode;
  interactive?: LineModel;
}) {
  const id = useId();
  const [chosenVoltage, setVoltage] = useState<number>();
  const model = interactive && {
    ...interactive,
    selected: chosenVoltage ?? interactive.voltage.initial,
  };
  const selectedStages = model
    ? [
        ...stages.map((stage) =>
          stage.name === 'Transmission'
            ? { ...stage, note: `${valueText(model.selected)} kV (model)` }
            : stage,
        ),
        { name: 'Consumer', note: 'Uses the supply' },
      ]
    : stages;
  const drawing = (
    <Diagram
      title={
        model
          ? 'From generator to consumer'
          : 'From generator to local distribution'
      }
      mode={mode}
      width={420}
      height={model ? 510 : 430}
      padding={32}
      world={{ x: 0, y: 0, width: 4, height: model ? 8.8 : 7.3 }}
      description={
        model
          ? `Generation feeds a step-up transformer, high-voltage transmission, a step-down transformer, local distribution and the consumer, in that order. In the single-phase comparison the selected receiving-end voltage is ${valueText(model.selected)} kilovolts. The data table compares current and conductor heat loss at that voltage and at the starting reference voltage.`
          : 'A generator feeds a step-up transformer. The National Grid carries power at a high AC voltage, for example 220 kV, which reduces current and resistive losses for the same power and power factor. Step-down transformers bring the voltage down for local distribution. Local transformers can supply 230 V between active and neutral to households.'
      }
    >
      {selectedStages.map(({ name, note }, index) => {
        const y = (model ? 8.15 : 6.65) - index * 1.5;
        return (
          <g key={name}>
            <WorldPath
              points={[
                { x: 0, y: y - 0.49 },
                { x: 4, y: y - 0.49 },
                { x: 4, y: y + 0.49 },
                { x: 0, y: y + 0.49 },
              ]}
              closed
            />
            <WorldLabel at={{ x: 2, y }} dy={-9} text={name} />
            <WorldLabel at={{ x: 2, y }} dy={10} text={note} />
            {index < selectedStages.length - 1 && (
              <ForceArrow
                from={{ x: 2, y: y - 0.49 }}
                to={{ x: 2, y: y - 1.01 }}
                monochrome
              />
            )}
          </g>
        );
      })}
    </Diagram>
  );
  if (!model) return drawing;

  const readingAt = (voltage: number) => {
    const current = (model.power * 1000) / voltage;
    const loss = (current ** 2 * model.resistance) / 1000;
    return { current: valueText(current), loss: valueText(loss) };
  };
  const selected = readingAt(model.selected);
  const rows: [string, number][] = [
    ['Reference', model.voltage.min],
    ['Selected', model.selected],
  ];
  return (
    <>
      {drawing}
      <div className={styles.controls}>
        <label htmlFor={id}>Transmission voltage</label>
        <input
          id={id}
          className={styles.slider}
          type="range"
          min={model.voltage.min}
          max={model.voltage.max}
          step={model.voltage.step}
          value={model.selected}
          aria-valuetext={`${valueText(model.selected)} kilovolts`}
          onChange={(event) => {
            setVoltage(event.currentTarget.valueAsNumber);
          }}
        />
        <span aria-hidden="true">{valueText(model.selected)} kV</span>
        <output htmlFor={id} aria-live="polite">
          {selected.current} A, {selected.loss} kW lost
        </output>
      </div>
      <DiagramData
        title={`Line losses at ${valueText(model.power)} MW and ${valueText(model.resistance)} Ω`}
        columns={['Setting', 'Voltage (kV)', 'Current (A)', 'Loss (kW)']}
        rows={rows.map(([label, voltage]) => {
          const { current, loss } = readingAt(voltage);
          return [label, valueText(voltage), current, loss];
        })}
      />
    </>
  );
}
