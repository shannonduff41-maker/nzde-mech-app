import { seedFrom } from '../../engine/random.ts';

import type { Point } from '../geometry.ts';

export const tensileMaterials = ['steel', 'aluminium'] as const;
export type TensileMaterial = (typeof tensileMaterials)[number];

export const tensileNames: Record<TensileMaterial, string> = {
  steel: 'Mild steel',
  aluminium: 'Aluminium alloy',
};

const profiles = {
  steel: {
    modulus: 205,
    proportionalLimit: 285,
    plastic: [
      [0.0018, 248],
      [0.009, 248],
      [0.025, 285],
      [0.058, 345],
      [0.095, 392],
      [0.145, 429],
      [0.177, 414],
      [0.207, 369],
      [0.232, 310],
    ],
    diameterRatio: 0.73,
  },
  aluminium: {
    modulus: 70,
    proportionalLimit: 140,
    plastic: [
      [0.0028, 182],
      [0.0043, 226],
      [0.0065, 250],
      [0.016, 275],
      [0.062, 320],
      [0.113, 343],
      [0.138, 329],
      [0.169, 282],
    ],
    diameterRatio: 0.82,
  },
} satisfies Record<
  TensileMaterial,
  {
    modulus: number;
    proportionalLimit: number;
    plastic: [number, number][];
    diameterRatio: number;
  }
>;

export const fitRowCount = 7;

/** Generate engineering load (kN) and extension (mm), with load noise and instrument resolution.
 * This is a teaching model for two illustrative specimens and supplies post-fracture gauge measurements.
 */
export function simulateTensileTrial(material: TensileMaterial, seed: number) {
  const rng = seedFrom('tensile-test', seed);
  const profile = profiles[material];
  const trueModulus = profile.modulus + rng.int(-3, 3);
  const length = rng.choice([40, 50, 60]);
  const diameter = rng.choice([8, 10, 12]);
  const area = (Math.PI * diameter ** 2) / 4;
  const modulusMPa = trueModulus * 1000;
  const terminal = profile.plastic.at(-1) ?? [0, 0];
  const points = [
    ...Array.from({ length: fitRowCount + 1 }, (_, index) => {
      const stress = (profile.proportionalLimit * index) / fitRowCount;
      return [stress / modulusMPa, stress];
    }),
    ...profile.plastic,
  ];
  const rows = points.map(([strain = 0, stress = 0], index) => ({
    extension: Number((strain * length).toFixed(5)),
    load: Number(
      Math.max(
        0,
        (stress * area) / 1000 + (index ? (rng.next() - 0.5) * 0.04 : 0),
      ).toFixed(3),
    ),
  }));
  return {
    material,
    trueModulus,
    length,
    diameter,
    rows,
    finalLength: Number(
      (length * (1 + terminal[0] - terminal[1] / modulusMPa)).toFixed(3),
    ),
    finalDiameter: Number(
      (diameter * (profile.diameterRatio + rng.int(-2, 2) / 100)).toFixed(2),
    ),
  };
}

/** Fit stress in MPa against strain as a ratio. Use the first seven elastic rows and a free intercept. */
export function measureTensileTrial(
  trial: ReturnType<typeof simulateTensileTrial>,
) {
  const area = (Math.PI * trial.diameter ** 2) / 4;
  const points = trial.rows.map(({ extension, load }) => ({
    x: extension / trial.length,
    y: (load * 1000) / area,
  }));
  const elastic = points.slice(0, fitRowCount);
  const meanX = elastic.reduce((sum, { x }) => sum + x, 0) / fitRowCount;
  const meanY = elastic.reduce((sum, { y }) => sum + y, 0) / fitRowCount;
  const slope =
    elastic.reduce((sum, { x, y }) => sum + (x - meanX) * (y - meanY), 0) /
    elastic.reduce((sum, { x }) => sum + (x - meanX) ** 2, 0);
  const intercept = meanY - slope * meanX;
  const yieldPoint =
    trial.material === 'steel'
      ? (points[fitRowCount] ?? { x: 0, y: 0 })
      : proofPoint(points, slope, intercept);
  return {
    points,
    intercept,
    modulus: slope / 1000,
    yieldPoint,
    yieldStress: yieldPoint.y,
    strength: Math.max(...points.map(({ y }) => y)),
    elongation: (100 * (trial.finalLength - trial.length)) / trial.length,
    reduction: 100 * (1 - (trial.finalDiameter / trial.diameter) ** 2),
  };
}

function proofPoint(points: Point[], slope: number, intercept: number) {
  const offset = ({ x, y }: Point) => y - (intercept + slope * (x - 0.002));
  for (const [index, left] of points.entries()) {
    const right = points[index + 1];
    if (right && offset(left) >= 0 && offset(right) < 0) {
      const fraction = offset(left) / (offset(left) - offset(right));
      return {
        x: left.x + fraction * (right.x - left.x),
        y: left.y + fraction * (right.y - left.y),
      };
    }
  }
  throw new Error('The simulated curve must cross its offset line.');
}

export const tensileMeasurements = [
  { key: 'modulus', label: 'Young’s modulus (GPa)', tolerance: 0.03 },
  { key: 'yieldStress', label: 'Yield stress (MPa)', tolerance: 0.03 },
  {
    key: 'strength',
    label: 'Ultimate tensile strength (MPa)',
    tolerance: 0.01,
  },
  {
    key: 'elongation',
    label: 'Elongation after fracture (%)',
    tolerance: 0.01,
  },
  { key: 'reduction', label: 'Reduction of area (%)', tolerance: 0.01 },
] as const;

type Measurement = (typeof tensileMeasurements)[number]['key'];
export type TensileResults = Record<Measurement, number>;

/** Compare measurements with the fitted dataset, allowing relative reading and calculation tolerances. */
export function checkTensileMeasurement(
  actual: number,
  expected: number,
  tolerance: number,
) {
  return Math.abs(actual / expected - 1) <= tolerance + Number.EPSILON;
}
