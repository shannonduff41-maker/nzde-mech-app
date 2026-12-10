import { useId, useState } from 'react';

import { Diagram } from '../diagram';
import { Dot, valueText } from '../drawing';
import { circuitNames, layoutCircuit } from './circuit-layout';
import { solveCircuit } from './circuit-solve';
import { CircuitSymbol } from './circuit-symbol';
import styles from './circuit.module.css';
import { DiagramData } from '../mechanics/diagram-data';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { CircuitNetlist } from './circuit-layout';

/** Live DC values: one resistance changes on a slider and a data table shows every reading. */
export interface CircuitInteraction {
  /** Source emf in V. */
  supply: number;
  /** Starting resistance in Ω of every resistor and lamp, keyed by element ID. */
  resistances: Readonly<Record<string, number>>;
  /** ID of the resistor the slider changes. */
  vary: string;
  min: number;
  max: number;
  step: number;
}

/** Render a node-to-node netlist as an IEC-style electrical schematic. */
export function Circuit({
  netlist,
  mode,
  title = 'Series–parallel circuit',
  interactive,
}: {
  netlist: CircuitNetlist;
  mode: DiagramMode;
  title?: string;
  interactive?: CircuitInteraction;
}) {
  const id = useId();
  const [chosen, setChosen] = useState<number>();
  const varied = interactive
    ? netlist.elements.find((element) => element.id === interactive.vary)
    : undefined;
  if (interactive && !varied)
    throw new RangeError(`No resistor "${interactive.vary}" to vary.`);
  const ohms = chosen ?? interactive?.resistances[interactive.vary] ?? 0;
  const live = interactive && {
    ...interactive,
    resistances: { ...interactive.resistances, [interactive.vary]: ohms },
  };
  const solution = live && solveCircuit(netlist, live.supply, live.resistances);
  const name = (element: { id: string; label?: string }) =>
    element.label ?? element.id;
  const { width, depth, symbols, wires, junctions } = layoutCircuit(netlist);
  const description = symbols
    .map(({ element, label }) => {
      const state =
        element.kind === 'switch' || element.kind === 'rcd'
          ? element.closed
            ? ' closed'
            : ' open'
          : '';
      const polarity =
        element.kind === 'cell' || element.kind === 'battery'
          ? ' (positive terminal first)'
          : '';
      return `${label}, ${circuitNames[element.kind]}${state}, connects ${element.from} to ${element.to}${polarity}.`;
    })
    .join(' ');
  const rcd = netlist.elements.some(({ kind }) => kind === 'rcd');
  /* eslint-disable jsx-a11y/no-noninteractive-tabindex -- The horizontal scroll container needs keyboard focus in WebKit. */
  const drawing = (
    <div
      className={styles.scroller}
      tabIndex={0}
      role="group"
      aria-label={`${title} drawing area`}
    >
      <div className={styles.drawing} style={{ width: width + 32 }}>
        <Diagram
          title={title}
          description={
            description +
            (rcd
              ? ' One RCD switching pole is shown. It trips on a residual current imbalance across the live conductors, including neutral for a single-phase supply.'
              : '')
          }
          mode={mode}
          width={width + 32}
          height={depth + 86}
          padding={16}
          world={{ x: 0, y: -depth - 23, width, height: depth + 54 }}
        >
          {wires.map(({ from, to }, index) => (
            <WorldPath key={index} points={[from, to]} />
          ))}
          {junctions.map((point, index) => (
            <Dot key={index} at={point} />
          ))}
          {symbols.map((symbol) => (
            <CircuitSymbol key={symbol.element.id} symbol={symbol} />
          ))}
        </Diagram>
      </div>
    </div>
  );
  /* eslint-enable jsx-a11y/no-noninteractive-tabindex */
  if (!live || !solution || !varied) return drawing;
  return (
    <>
      {drawing}
      <div className={styles.controls}>
        <label htmlFor={id}>{name(varied)} resistance</label>
        <input
          id={id}
          className={styles.slider}
          type="range"
          min={live.min}
          max={live.max}
          step={live.step}
          value={ohms}
          aria-valuetext={`${valueText(ohms)} ohms`}
          onChange={(event) => {
            setChosen(event.currentTarget.valueAsNumber);
          }}
        />
        <output htmlFor={id} aria-live="polite">
          {valueText(ohms)} Ω, supply current{' '}
          {valueText(solution.supplyCurrent)} A
        </output>
      </div>
      <DiagramData
        title={`Live values with a ${valueText(live.supply)} V supply`}
        columns={[
          'Component',
          'Resistance (Ω)',
          'Voltage (V)',
          'Current (A)',
          'Power (W)',
        ]}
        rows={[
          ...solution.elements.map((element) => {
            const source = netlist.elements.find(
              (candidate) => candidate.id === element.id,
            );
            return [
              source ? name(source) : element.id,
              valueText(element.ohms),
              valueText(element.volts),
              valueText(element.amps),
              valueText(element.watts),
            ];
          }),
          ...netlist.elements
            .filter(({ kind }) => kind === 'voltmeter')
            .map((meter) => [
              `Voltmeter ${name(meter)}`,
              '—',
              valueText(solution.voltmeters[meter.id] ?? 0),
              '—',
              '—',
            ]),
          [
            'Supply (whole circuit)',
            valueText(live.supply / solution.supplyCurrent),
            valueText(live.supply),
            valueText(solution.supplyCurrent),
            valueText(solution.supplyPower),
          ],
        ]}
      />
    </>
  );
}
