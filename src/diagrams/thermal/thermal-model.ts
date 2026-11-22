export interface WaterProperties {
  /** Constant sensible heat capacities in J/(kg·K). */
  solidCapacity: number;
  liquidCapacity: number;
  vapourCapacity: number;
  /** Latent heats in J/kg. */
  fusion: number;
  vaporisation: number;
}

/** Return energy (kJ) and temperature (°C) knots for water near standard atmospheric pressure. */
export function heatingStages(
  mass: number,
  start: number,
  end: number,
  properties: WaterProperties,
) {
  const {
    solidCapacity,
    liquidCapacity,
    vapourCapacity,
    fusion,
    vaporisation,
  } = properties;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start <= -273.15 ||
    start > 0 ||
    end < 100 ||
    ![
      mass,
      solidCapacity,
      liquidCapacity,
      vapourCapacity,
      fusion,
      vaporisation,
    ].every((value) => Number.isFinite(value) && value > 0)
  )
    throw new RangeError(
      'Heating requires ice at or below 0 °C and steam at or above 100 °C.',
    );
  const stages = [
    { temperature: 0, energy: -start * solidCapacity },
    { temperature: 0, energy: fusion },
    { temperature: 100, energy: 100 * liquidCapacity },
    { temperature: 100, energy: vaporisation },
    { temperature: end, energy: (end - 100) * vapourCapacity },
  ];
  let specificEnergy = 0;
  return [
    { x: 0, y: start },
    ...stages.map(({ temperature, energy }) => {
      specificEnergy += energy;
      return { x: (mass * specificEnergy) / 1000, y: temperature };
    }),
  ];
}

export interface WallLayer {
  name: string;
  /** Thickness in m. */
  thickness: number;
  /** Thermal conductivity in W/(m·K). */
  conductivity: number;
}

/** Solve steady 1D conduction with constant layer conductivities and perfect thermal contact. */
export function wallProfile(
  layers: readonly WallLayer[],
  left: number,
  right: number,
) {
  if (
    !Number.isFinite(left) ||
    !Number.isFinite(right) ||
    !layers.length ||
    layers.some(
      ({ thickness, conductivity }) =>
        ![thickness, conductivity].every(
          (value) => Number.isFinite(value) && value > 0,
        ),
    )
  )
    throw new RangeError(
      'Wall layers require positive, finite thickness and conductivity.',
    );
  const resistance = layers.map(
    ({ thickness, conductivity }) => thickness / conductivity,
  );
  const heatFlux =
    (left - right) / resistance.reduce((sum, layer) => sum + layer, 0);
  let distance = 0;
  let temperature = left;
  return {
    heatFlux,
    points: [
      { x: 0, y: left },
      ...layers.map(({ thickness, conductivity }, index) => {
        distance += thickness;
        temperature -= (heatFlux * thickness) / conductivity;
        return {
          x: distance,
          y: index === layers.length - 1 ? right : temperature,
        };
      }),
    ],
  };
}
