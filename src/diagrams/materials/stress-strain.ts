import type { Point } from '../geometry';

export type MaterialKind = 'mild-steel' | 'aluminium' | 'brittle';

interface MaterialCurve {
  name: string;
  /** Engineering strain (ratio) and engineering stress (MPa). */
  points: readonly [Point, Point, ...Point[]];
  ultimate: Point;
  fracture: Point;
  detail?: {
    limit: number;
    features: readonly { label: string; point: Point; side: 1 | -1 }[];
    offset?: { intercept: number; modulus: number; proof: Point };
  };
  explanation: string;
}

const upper = { x: 0.00145, y: 290 };
const lower = { x: 0.0018, y: 254 };
const steelUTS = { x: 0.15, y: 430 };
const steelEnd = { x: 0.235, y: 310 };

const offset = 0.002;
const aluminiumModulus = 70_000;
const proof = { x: 0.0055, y: aluminiumModulus * (0.0055 - offset) };
const aluminiumUTS = { x: 0.115, y: 345 };
const aluminiumEnd = { x: 0.17, y: 280 };

const ironEnd = { x: 0.0031, y: 190 };
const origin = { x: 0, y: 0 };

/** Illustrative tensile curves for teaching, with engineering stress based on original area. */
export const materialCurves: Record<MaterialKind, MaterialCurve> = {
  'mild-steel': {
    name: 'Mild steel',
    points: [
      origin,
      upper,
      lower,
      { x: 0.014, y: 254 },
      { x: 0.023, y: 269 },
      { x: 0.047, y: 321 },
      { x: 0.076, y: 374 },
      { x: 0.104, y: 410 },
      { x: 0.129, y: 425 },
      steelUTS,
      { x: 0.176, y: 422 },
      { x: 0.195, y: 399 },
      { x: 0.215, y: 363 },
      steelEnd,
    ],
    ultimate: steelUTS,
    fracture: steelEnd,
    detail: {
      limit: 0.016,
      features: [
        { label: 'Upper yield', point: upper, side: 1 },
        { label: 'Lower yield', point: lower, side: 1 },
      ],
    },
    explanation:
      'The initially linear elastic region ends at the upper yield point. Stress drops to the lower yield point and remains nearly constant while yielding spreads. Strain hardening raises the engineering stress to the ultimate tensile strength. Necking then reduces the engineering stress until fracture.',
  },
  aluminium: {
    name: 'Aluminium',
    points: [
      origin,
      { x: 0.002, y: 140 },
      { x: 0.0025, y: 172 },
      { x: 0.0035, y: 213 },
      { x: 0.0045, y: 233 },
      proof,
      { x: 0.008, y: 260 },
      { x: 0.019, y: 278 },
      { x: 0.036, y: 302 },
      { x: 0.063, y: 326 },
      { x: 0.092, y: 342 },
      aluminiumUTS,
      { x: 0.137, y: 335 },
      { x: 0.153, y: 313 },
      aluminiumEnd,
    ],
    ultimate: aluminiumUTS,
    fracture: aluminiumEnd,
    detail: {
      limit: 0.01,
      features: [{ label: '0.2% proof', point: proof, side: -1 }],
      offset: { intercept: offset, modulus: aluminiumModulus, proof },
    },
    explanation:
      'The initial linear elastic slope is followed by gradual yielding. A dashed line parallel to the elastic slope starts at strain 0.2% and intersects the material curve at the 0.2% proof stress. The curve reaches its ultimate tensile strength, then necking reduces the engineering stress until fracture.',
  },
  brittle: {
    name: 'Brittle cast iron',
    points: [
      origin,
      { x: 0.00045, y: 46 },
      { x: 0.00091, y: 85 },
      { x: 0.00142, y: 121 },
      { x: 0.00195, y: 151 },
      { x: 0.00251, y: 175 },
      ironEnd,
    ],
    ultimate: ironEnd,
    fracture: ironEnd,
    explanation:
      'Engineering stress rises to the ultimate tensile strength, where the specimen fractures at low strain. There is little plastic deformation and no appreciable necking.',
  },
};
