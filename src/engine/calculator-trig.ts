const circle = [0, 1, 0, -1];
const direct = [Math.sin, Math.cos, Math.tan];
const inverse = [Math.asin, Math.acos, Math.atan];

/** Scalar trigonometry for the calculator inside the expression sandbox. */
export function calculatorTrig(...args: number[]): number {
  const [operation = -1, degrees, value = NaN] = args;
  if (args.length !== 3 || !Number.isFinite(value))
    throw new RangeError('Enter one angle or ratio.');
  const quadrant = degrees ? 90 : Math.PI / 2;
  const fn = direct[operation];
  if (!fn)
    return (
      (inverse[operation - 3]?.(value) ?? NaN) * (degrees ? 180 / Math.PI : 1)
    );

  if (Math.abs(value) >= (degrees ? 9e9 : 157079632.7))
    throw new RangeError('Angle is out of range.');
  const quarterTurns = value / quadrant;
  const quadrantal = ((quarterTurns % 4) + 4) % 4;
  if (Number.isInteger(quarterTurns)) {
    if (operation === 2) {
      if (quadrantal % 2 !== 0)
        throw new RangeError('Tangent is undefined at this angle.');
      return 0;
    }
    return circle[(quadrantal + operation) % 4] ?? NaN;
  }
  if (operation === 2 && Number.isInteger(quarterTurns - 0.5))
    return quarterTurns % 2 === 0.5 || quarterTurns % 2 === -1.5 ? 1 : -1;
  const radians = degrees ? (value % 360) * (Math.PI / 180) : value;
  return fn(radians);
}
