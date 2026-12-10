import type { CircuitElement, CircuitNetlist } from './circuit-layout';

/** Steady DC result for one resistive element, signed from its `from` node to its `to` node. */
export interface ElementResult {
  id: string;
  ohms: number;
  volts: number;
  amps: number;
  watts: number;
}

export interface CircuitSolution {
  /** Current delivered by the source out of its positive terminal. */
  supplyCurrent: number;
  /** Power delivered by the source. */
  supplyPower: number;
  elements: ElementResult[];
  /** Potential of every node relative to the source’s negative terminal. */
  nodes: Record<string, number>;
  /** Reading of each ideal voltmeter, from its `from` node to its `to` node. */
  voltmeters: Record<string, number>;
}

const sources = new Set(['cell', 'battery']);
const resistive = new Set(['resistor', 'lamp']);
/** Ideal ammeters, fuses and closed contacts join their two nodes. */
const shorts = (element: CircuitElement) =>
  element.kind === 'ammeter' ||
  element.kind === 'fuse' ||
  ((element.kind === 'switch' || element.kind === 'rcd') &&
    element.closed !== false);

/**
 * Solve a DC netlist with one cell or battery by modified nodal analysis.
 * Ideal ammeters, fuses and closed switches are shorts. Voltmeters and open switches carry no current.
 */
export function solveCircuit(
  netlist: CircuitNetlist,
  supply: number,
  resistances: Readonly<Record<string, number>>,
): CircuitSolution {
  const source = netlist.elements.filter(({ kind }) => sources.has(kind));
  const [cell] = source;
  if (!cell || source.length > 1)
    throw new Error('The circuit needs exactly one cell or battery.');
  if (netlist.elements.some(({ kind }) => kind === 'ac'))
    throw new Error('Use a DC source for live circuit values.');
  if (!(Number.isFinite(supply) && supply > 0))
    throw new Error('The supply voltage must be positive.');

  const parent = new Map<string, string>();
  const root = (node: string): string => {
    let here = node;
    while (parent.has(here)) here = parent.get(here) ?? here;
    return here;
  };
  for (const element of netlist.elements)
    if (shorts(element)) {
      const a = root(element.from);
      const b = root(element.to);
      if (a !== b) parent.set(a, b);
    }

  const loads = netlist.elements.filter(({ kind }) => resistive.has(kind));
  for (const { id } of loads) {
    const ohms = resistances[id];
    if (ohms === undefined || !(Number.isFinite(ohms) && ohms > 0))
      throw new Error(`Give ${id} a positive resistance.`);
  }
  const ground = root(cell.to);
  const positive = root(cell.from);
  if (ground === positive) throw new Error('The source is short-circuited.');
  const nodes = [
    ...new Set(
      [cell, ...loads].flatMap(({ from, to }) => [root(from), root(to)]),
    ),
  ].filter((node) => node !== ground);
  const index = new Map(nodes.map((node, i) => [node, i]));
  // Unknowns: node potentials, then the source current flowing into its positive node.
  const size = nodes.length + 1;
  const matrix = Array.from({ length: size }, () =>
    new Array<number>(size + 1).fill(0),
  );
  const add = (row: number, column: number, value: number) => {
    const line = matrix[row];
    if (line) line[column] = (line[column] ?? 0) + value;
  };
  for (const { id, from, to } of loads) {
    const g = 1 / (resistances[id] ?? 1);
    const a = index.get(root(from));
    const b = index.get(root(to));
    if (a !== undefined) add(a, a, g);
    if (b !== undefined) add(b, b, g);
    if (a !== undefined && b !== undefined) {
      add(a, b, -g);
      add(b, a, -g);
    }
  }
  const p = index.get(positive) ?? 0;
  const k = size - 1;
  add(p, k, -1);
  add(k, p, 1);
  add(k, size, supply);

  for (let pivot = 0; pivot < size; pivot++) {
    let best = pivot;
    for (let row = pivot + 1; row < size; row++)
      if (
        Math.abs(matrix[row]?.[pivot] ?? 0) >
        Math.abs(matrix[best]?.[pivot] ?? 0)
      )
        best = row;
    const top = matrix[best] ?? [];
    const lead = top[pivot] ?? 0;
    if (Math.abs(lead) < 1e-12)
      throw new Error('Part of the circuit is not connected to the source.');
    matrix[best] = matrix[pivot] ?? [];
    matrix[pivot] = top;
    for (let row = 0; row < size; row++) {
      const line = matrix[row];
      if (row === pivot || !line) continue;
      const factor = (line[pivot] ?? 0) / lead;
      if (factor === 0) continue;
      for (let column = pivot; column <= size; column++)
        line[column] = (line[column] ?? 0) - factor * (top[column] ?? 0);
    }
  }
  const solved = (i: number) => {
    const line = matrix[i] ?? [];
    return (line[size] ?? 0) / (line[i] ?? 1);
  };
  const potential: Record<string, number> = { [ground]: 0 };
  nodes.forEach((node, i) => (potential[node] = solved(i)));
  const at = (node: string) => potential[root(node)] ?? 0;
  const supplyCurrent = solved(k);
  return {
    supplyCurrent,
    supplyPower: supply * supplyCurrent,
    nodes: Object.fromEntries(
      [...new Set(netlist.elements.flatMap(({ from, to }) => [from, to]))].map(
        (node) => [node, at(node)],
      ),
    ),
    elements: loads.map(({ id, from, to }) => {
      const ohms = resistances[id] ?? 1;
      const volts = at(from) - at(to);
      const amps = volts / ohms;
      return { id, ohms, volts, amps, watts: volts * amps };
    }),
    voltmeters: Object.fromEntries(
      netlist.elements
        .filter(({ kind }) => kind === 'voltmeter')
        .map(({ id, from, to }) => [id, at(from) - at(to)]),
    ),
  };
}
