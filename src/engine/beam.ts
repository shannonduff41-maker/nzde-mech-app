/** Coordinates run right from the left end (m). Load inputs are positive down (kN or kN/m). */
export interface BeamModel {
  length: number;
  supports?: { a: number; b: number };
  points: readonly { at: number; force: number }[];
  distributed: readonly { from: number; to: number; rate: number }[];
  /** Uniform weight intensity over the entire member, in kN/m. */
  selfWeight?: number;
}

interface BeamSection {
  from: number;
  to: number;
  /** Internal shear on the right of from, including any point action at from. */
  shear: number;
  moment: number;
  rate: number;
}

interface Extremum {
  at: number;
  value: number;
}

/** Include self-weight as a load over the physical beam, including any overhang. */
export function beamDistributedLoads({
  distributed,
  length,
  selfWeight,
}: BeamModel) {
  return selfWeight === undefined
    ? distributed
    : [...distributed, { from: 0, to: length, rate: selfWeight }];
}

/** Solve vertical equilibrium for a pin and a roller, with positive reactions upwards. */
export function beamReactions(model: BeamModel) {
  const { a, b } = model.supports ?? { a: 0, b: model.length };
  const actions = [
    ...model.points,
    ...beamDistributedLoads(model).map(({ from, to, rate }) => ({
      at: (from + to) / 2,
      force: rate * (to - from),
    })),
  ];
  let total = 0;
  let momentA = 0;
  for (const { at, force } of actions) {
    total += force;
    momentA += force * (at - a);
  }
  const reactionB = momentA / (b - a);
  return { a: total - reactionB, b: reactionB };
}

/** Evaluate an open section under constant intensity. Positive M is sagging and dM/dx = V. */
export function beamSectionAt(section: BeamSection, x: number) {
  const dx = x - section.from;
  return {
    shear: section.shear - section.rate * dx,
    moment: section.moment + dx * (section.shear - (section.rate * dx) / 2),
  };
}

/** Get the exact linear shear and quadratic bending segments, plus signed extrema. */
export function analyseBeam(model: BeamModel) {
  const { a, b } = model.supports ?? { a: 0, b: model.length };
  const reactions = beamReactions(model);
  const events = new Map<number, { jump: number; rateChange: number }>();
  function add(at: number, jump: number, rateChange: number) {
    const current = events.get(at) ?? { jump: 0, rateChange: 0 };
    events.set(at, {
      jump: current.jump + jump,
      rateChange: current.rateChange + rateChange,
    });
  }
  add(0, 0, 0);
  add(model.length, 0, 0);
  add(a, reactions.a, 0);
  add(b, reactions.b, 0);
  for (const { at, force } of model.points) add(at, -force, 0);
  for (const { from, to, rate } of beamDistributedLoads(model)) {
    add(from, 0, rate);
    add(to, 0, -rate);
  }
  const positions = [...events].sort(([x1], [x2]) => x1 - x2);
  const sections: BeamSection[] = [];
  let shear = 0;
  let moment = 0;
  let rate = 0;
  let shearMin: Extremum = { at: 0, value: 0 };
  let shearMax = shearMin;
  let momentMin = shearMin;
  let momentMax = shearMin;
  function record(x: number, v: number, m: number) {
    if (v < shearMin.value) shearMin = { at: x, value: v };
    if (v > shearMax.value) shearMax = { at: x, value: v };
    if (m < momentMin.value) momentMin = { at: x, value: m };
    if (m > momentMax.value) momentMax = { at: x, value: m };
  }
  for (const [index, [from, event]] of positions.entries()) {
    const to = positions[index + 1]?.[0];
    if (to === undefined) break;
    shear += event.jump;
    rate += event.rateChange;
    const section = { from, to, shear, moment, rate };
    sections.push(section);
    record(from, shear, moment);
    const zero = from + shear / rate;
    if (zero > from && zero < to)
      record(zero, 0, beamSectionAt(section, zero).moment);
    ({ shear, moment } = beamSectionAt(section, to));
    // With no applied end couple, the free body cut at the physical end has zero moment.
    record(to, shear, to === model.length ? 0 : moment);
  }
  return {
    reactions,
    sections,
    extrema: { shearMin, shearMax, momentMin, momentMax },
  };
}
