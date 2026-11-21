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
// Keep short SI prefixes on t, which mathjs also supplies as a built-in.
math.createUnit(
  {
    t: { definition: '1000 kg', prefixes: 'short' },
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
math.import({ true: true, false: false, ...disabled }, { override: true });

/** Attach a shared mathjs unit to a numeric template parameter. */
export function quantity(value: number, unit: string): Unit {
  return math.unit(value, unit);
}
