const gravity = 9.81;
export const lessonAtmosphere = 101_300;

export interface FluidLayer {
  /** Vertical thickness in m. */
  depth: number;
  /** Density in kg/m³. */
  density: number;
}

export interface ManometerModel {
  /** Pressures at the taps in Pa, on the same datum. */
  pressure: number;
  reference?: number;
  /** Density of the continuous manometer liquid in kg/m³. */
  density: number;
  /** Optional lighter, immiscible liquid over the left interface. */
  leftLiquid?: FluidLayer;
  /** Right limb inclination above horizontal in degrees. */
  angle?: number;
  /** Left to right bore area ratio, measured normal to each limb. */
  areaRatio?: number;
}

/** Solve static pressure balance and volume conservation about the equal-level datum. */
export function manometerLevels({
  pressure,
  reference = lessonAtmosphere,
  density,
  leftLiquid,
  angle = 90,
  areaRatio = 1,
}: ManometerModel) {
  if (
    ![pressure, reference, density, angle, areaRatio].every(Number.isFinite) ||
    density <= 0 ||
    angle <= 0 ||
    angle > 90 ||
    areaRatio <= 0
  )
    throw new RangeError('Invalid manometer properties.');
  if (leftLiquid) {
    checkLayer(leftLiquid);
    if (leftLiquid.density >= density)
      throw new RangeError(
        'The upper liquid must be lighter than the manometer liquid.',
      );
  }
  const assist = leftLiquid
    ? leftLiquid.density * gravity * leftLiquid.depth
    : 0;
  const difference = (pressure - reference + assist) / (density * gravity);
  const ratio = areaRatio * Math.sin((angle * Math.PI) / 180);
  const left = -difference / (1 + ratio);
  return { left, right: difference + left, difference };
}

/** Compute column height in m above the cistern surface, allowing vapour pressure in Pa. */
export function barometerHead(
  atmosphere: number,
  density: number,
  vapourPressure = 0,
) {
  if (
    ![atmosphere, density, vapourPressure].every(Number.isFinite) ||
    atmosphere <= vapourPressure ||
    vapourPressure < 0 ||
    density <= 0
  )
    throw new RangeError(
      'A barometer requires positive column head and density.',
    );
  return (atmosphere - vapourPressure) / (density * gravity);
}

function checkLayer({ density, depth }: FluidLayer) {
  if (![density, depth].every((value) => Number.isFinite(value) && value > 0)) {
    throw new RangeError(
      'Fluid density and layer depth must be positive and finite.',
    );
  }
}

/** Return gauge pressure in Pa at every interface, from the free surface downwards. */
export function tankPressure(layers: readonly FluidLayer[]) {
  let pressure = 0;
  let previousDensity = 0;
  return [
    0,
    ...layers.map((layer) => {
      checkLayer(layer);
      if (layer.density < previousDensity)
        throw new RangeError('Layer density must increase downwards.');
      previousDensity = layer.density;
      pressure += layer.density * gravity * layer.depth;
      return pressure;
    }),
  ];
}

/** Solve the one-sided gauge-pressure triangle for a vertical dam, per metre of wall width. */
export function damPressure(depth: number, density: number) {
  checkLayer({ depth, density });
  const base = density * gravity * depth;
  return { base, resultant: (base * depth) / 2, height: depth / 3 };
}
