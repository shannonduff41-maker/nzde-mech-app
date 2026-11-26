import {
  create,
  absDependencies,
  acosDependencies,
  addDependencies,
  andDependencies,
  andTransformDependencies,
  asinDependencies,
  atan2Dependencies,
  cosDependencies,
  createUnitDependencies,
  divideDependencies,
  eDependencies,
  equalDependencies,
  expDependencies,
  largerDependencies,
  largerEqDependencies,
  log10Dependencies,
  logDependencies,
  maxDependencies,
  maxTransformDependencies,
  minDependencies,
  minTransformDependencies,
  modDependencies,
  multiplyDependencies,
  notDependencies,
  nthRootDependencies,
  orDependencies,
  orTransformDependencies,
  parseDependencies,
  piDependencies,
  powDependencies,
  roundDependencies,
  sinDependencies,
  smallerDependencies,
  smallerEqDependencies,
  sqrtDependencies,
  subtractDependencies,
  tanDependencies,
  toDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
  unequalDependencies,
  unitDependencies,
  xorDependencies,
} from 'mathjs';

import { beamReactions } from './beam.ts';
import { calculatorTrig } from './calculator-trig.ts';

import type { Unit } from 'mathjs';

export const math = create({
  ...absDependencies,
  ...acosDependencies,
  ...addDependencies,
  ...andDependencies,
  ...andTransformDependencies,
  ...asinDependencies,
  ...atan2Dependencies,
  ...cosDependencies,
  ...createUnitDependencies,
  ...divideDependencies,
  ...eDependencies,
  ...equalDependencies,
  ...expDependencies,
  ...largerDependencies,
  ...largerEqDependencies,
  ...log10Dependencies,
  ...logDependencies,
  ...maxDependencies,
  ...maxTransformDependencies,
  ...minDependencies,
  ...minTransformDependencies,
  ...modDependencies,
  ...multiplyDependencies,
  ...notDependencies,
  ...nthRootDependencies,
  ...orDependencies,
  ...orTransformDependencies,
  ...parseDependencies,
  ...piDependencies,
  ...powDependencies,
  ...roundDependencies,
  ...sinDependencies,
  ...smallerDependencies,
  ...smallerEqDependencies,
  ...sqrtDependencies,
  ...subtractDependencies,
  ...tanDependencies,
  ...toDependencies,
  ...unaryMinusDependencies,
  ...unaryPlusDependencies,
  ...unequalDependencies,
  ...unitDependencies,
  ...xorDependencies,
});

// Initialise the shared registry before disabling configuration for expressions.
math.createUnit(
  {
    t: '1000 kg',
    tonne: '1 t',
    kt: '1000 t',
    Mt: '1e6 t',
    Gt: '1e9 t',
    rev: `${String(2 * Math.PI)} rad`,
    rpm: '1 rev/min',
    mmHg: { definition: '133.322 Pa', aliases: ['mmhg'] },
    kWh: '3600000 J',
    unit: '1 kWh',
    deltaK: '1 K',
    deltaDegC: '1 K',
  },
  { override: true },
);

// mathjs also defines conventional water-column pressure units. Head in the
// app is a length, and the pressure calculation needs the specified ρ and g.
delete math.Unit.UNITS.mmH2O;
delete math.Unit.UNITS.mmh2o;
delete math.Unit.UNITS.cmH2O;
delete math.Unit.UNITS.cmh2o;

export const parse = math.parse;
export const disabled = {
  import: false,
  createUnit: false,
  evaluate: false,
  parse: false,
  simplify: false,
};
// Scalar expression adapter. Superposition lets declarative templates sum the
// reaction from any number of equivalent point loads without accepting arrays.
function beamReactionA(length: Unit, at: Unit, force: Unit): Unit {
  return quantity(
    beamReactions({
      length: length.toNumber('m'),
      points: [{ at: at.toNumber('m'), force: force.toNumber('kN') }],
      distributed: [],
    }).a,
    'kN',
  );
}

math.import(
  { true: true, false: false, beamReactionA, calculatorTrig, ...disabled },
  { override: true },
);

/** Attach a shared mathjs unit to a numeric template parameter. */
export function quantity(value: number, unit: string): Unit {
  return math.unit(value, unit);
}
