import { diagramTheme } from '../theme';

import type { Bounds, Point } from '../geometry';

export type CircuitKind =
  | 'cell'
  | 'battery'
  | 'resistor'
  | 'lamp'
  | 'switch'
  | 'ammeter'
  | 'voltmeter'
  | 'ac'
  | 'fuse'
  | 'rcd';

export interface CircuitElement {
  id: string;
  kind: CircuitKind;
  /** The positive terminal of cells and batteries. */
  from: string;
  to: string;
  /** Single-line annotation, for example R₁ 220 Ω. */
  label?: string;
  /** Contact state for switches. */
  closed?: boolean;
}

export interface CircuitNetlist {
  elements: readonly CircuitElement[];
  /** Ordered layout terminals. Omit to find a reducible pair from the graph. */
  terminals?: readonly [string, string];
}

export const circuitNames: Record<CircuitKind, string> = {
  cell: 'cell',
  battery: 'battery',
  resistor: 'resistor',
  lamp: 'lamp',
  switch: 'switch',
  ammeter: 'ammeter',
  voltmeter: 'voltmeter',
  ac: 'AC source',
  fuse: 'fuse',
  rcd: 'residual current device',
};
const shortNames: Partial<Record<CircuitKind, string>> = {
  rcd: 'RCD',
  ac: 'AC source',
  ammeter: 'Ammeter',
  voltmeter: 'Voltmeter',
};

export const symbolHalfWidth = 17;
const branchGap = 62;
const railInset = 16;

type Network =
  | { element: CircuitElement; reversed: boolean }
  | { kind: 'series' | 'parallel'; children: readonly Network[] };
interface Edge {
  from: string;
  to: string;
  network: Network;
}

function reverse(network: Network): Network {
  if ('element' in network) return { ...network, reversed: !network.reversed };
  const children = network.children.map(reverse);
  return {
    ...network,
    children: network.kind === 'series' ? children.reverse() : children,
  };
}

function fromNode(edge: Edge, node: string) {
  return edge.from === node ? edge.network : reverse(edge.network);
}

function combine(
  kind: 'series' | 'parallel',
  left: Network,
  right: Network,
): Network {
  const children = (network: Network) =>
    'kind' in network && network.kind === kind ? network.children : [network];
  return { kind, children: [...children(left), ...children(right)] };
}

function reduce(
  elements: readonly CircuitElement[],
  start: string,
  end: string,
): Network | undefined {
  const edges: Edge[] = elements.map((element) => ({
    from: element.from,
    to: element.to,
    network: { element, reversed: false },
  }));
  const nodes = new Set(elements.flatMap(({ from, to }) => [from, to]));
  while (edges.length > 1) {
    const parallel = edges.find((edge, index) =>
      edges
        .slice(index + 1)
        .some(
          (other) =>
            (edge.from === other.from && edge.to === other.to) ||
            (edge.from === other.to && edge.to === other.from),
        ),
    );
    if (parallel) {
      const next = edges.findIndex(
        (edge) =>
          edge !== parallel &&
          ((edge.from === parallel.from && edge.to === parallel.to) ||
            (edge.from === parallel.to && edge.to === parallel.from)),
      );
      const other = edges[next];
      if (!other) return;
      parallel.network = combine(
        'parallel',
        parallel.network,
        fromNode(other, parallel.from),
      );
      edges.splice(next, 1);
      continue;
    }

    const connected = (node: string) =>
      edges.filter(({ from, to }) => from === node || to === node);
    const junction = [...nodes].find(
      (node) => node !== start && node !== end && connected(node).length === 2,
    );
    if (junction === undefined) return;
    const [left, right] = connected(junction);
    if (!left || !right) return;
    const from = left.from === junction ? left.to : left.from;
    const to = right.from === junction ? right.to : right.from;
    const series = combine(
      'series',
      fromNode(left, from),
      fromNode(right, junction),
    );
    edges.splice(edges.indexOf(right), 1);
    edges.splice(edges.indexOf(left), 1, { from, to, network: series });
    nodes.delete(junction);
  }
  const [edge] = edges;
  if (
    edge &&
    ((edge.from === start && edge.to === end) ||
      (edge.to === start && edge.from === end))
  ) {
    return fromNode(edge, start);
  }
}

export interface CircuitSymbol {
  element: CircuitElement;
  at: Point;
  reversed: boolean;
  label: string;
  /** Whole symbol and its annotation, excluding this element's own wire stubs. */
  box: Bounds;
}

interface Wire {
  from: Point;
  to: Point;
  owner?: string;
}

const symbolLabel = (element: CircuitElement) =>
  element.label ?? shortNames[element.kind] ?? element.id;

function measure(network: Network): { width: number; depth: number } {
  if ('element' in network) {
    return {
      width: Math.max(
        66,
        Array.from(symbolLabel(network.element)).length *
          diagramTheme.font.size +
          20,
      ),
      depth: 0,
    };
  }
  const sizes = network.children.map(measure);
  return network.kind === 'series'
    ? {
        width: sizes.reduce((sum, { width }) => sum + width, 0),
        depth: Math.max(...sizes.map(({ depth }) => depth)),
      }
    : {
        width: Math.max(...sizes.map(({ width }) => width)) + 2 * railInset,
        depth:
          sizes.reduce((sum, { depth }) => sum + depth, 0) +
          (sizes.length - 1) * branchGap,
      };
}

/** Reduce a two-terminal series–parallel graph and route split/join wires in disjoint corridors. */
export function layoutCircuit({ elements, terminals }: CircuitNetlist) {
  if (
    !elements.length ||
    new Set(elements.map(({ id }) => id)).size !== elements.length ||
    elements.some(({ from, to }) => !from || !to || from === to)
  ) {
    throw new RangeError(
      'A circuit needs uniquely identified elements with distinct node endpoints.',
    );
  }
  const nodes = [...new Set(elements.flatMap(({ from, to }) => [from, to]))];
  const pairs = terminals
    ? [terminals]
    : nodes.flatMap((from, index) =>
        nodes
          .slice(index + 1)
          .map((to) => [from, to] satisfies [string, string]),
      );
  let root: Network | undefined;
  for (const [from, to] of pairs) {
    root = reduce(elements, from, to);
    if (root) break;
  }
  if (!root)
    throw new RangeError(
      'The netlist is not a two-terminal series–parallel circuit.',
    );

  const symbols: CircuitSymbol[] = [];
  const wires: Wire[] = [];
  const junctions: Point[] = [];

  function route(network: Network, x: number, y: number) {
    const { width } = measure(network);
    if ('element' in network) {
      const { element, reversed } = network;
      const at = { x: x + width / 2, y };
      symbols.push({
        element,
        reversed,
        at,
        label: symbolLabel(element),
        box: { x: x + 7, y: y - 22, width: width - 14, height: 56 },
      });
      wires.push(
        {
          from: { x, y },
          to: { x: at.x - symbolHalfWidth, y },
          owner: element.id,
        },
        {
          from: { x: at.x + symbolHalfWidth, y },
          to: { x: x + width, y },
          owner: element.id,
        },
      );
      return;
    }

    if (network.kind === 'series') {
      let next = x;
      for (const child of network.children) {
        route(child, next, y);
        next += measure(child).width;
      }
      return;
    }

    let row = y;
    let last = y;
    for (const [index, child] of network.children.entries()) {
      const size = measure(child);
      const inset = (width - size.width) / 2;
      route(child, x + inset, row);
      wires.push(
        { from: { x, y: row }, to: { x: x + inset, y: row } },
        {
          from: { x: x + width - inset, y: row },
          to: { x: x + width, y: row },
        },
      );
      if (index < network.children.length - 1)
        junctions.push({ x, y: row }, { x: x + width, y: row });
      last = row;
      row -= size.depth + branchGap;
    }
    wires.push(
      { from: { x, y }, to: { x, y: last } },
      { from: { x: x + width, y }, to: { x: x + width, y: last } },
    );
  }

  route(root, 0, 0);
  return { ...measure(root), symbols, wires, junctions };
}
