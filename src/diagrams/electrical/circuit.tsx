import { Diagram } from '../diagram';
import { Dot } from '../drawing';
import { circuitNames, layoutCircuit } from './circuit-layout';
import { CircuitSymbol } from './circuit-symbol';
import styles from './circuit.module.css';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { CircuitNetlist } from './circuit-layout';

/** Render a node-to-node netlist as an IEC-style electrical schematic. */
export function Circuit({
  netlist,
  mode,
  title = 'Series–parallel circuit',
}: {
  netlist: CircuitNetlist;
  mode: DiagramMode;
  title?: string;
}) {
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
  return (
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
}
