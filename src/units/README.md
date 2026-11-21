# Units

Import the synchronous API from `src/units/index.ts`. Quantities with units are mathjs
`Unit` values from the same registry used by `quantity()` and `compileExpression()`.
A bare number or a value with explicit unit `1` is a scalar.

```ts
const pressure = parseQuantity('101 300 Pa');
formatQuantity(pressure, { unit: 'kPa', sigFigs: 4 }); // 101.3 kPa

const start = parseQuantity('20 °C');
const rise = temperatureDelta(5, 'K'); // Also parseQuantity('delta 5 K')
formatQuantity(addTemperatureDelta(start, rise)); // 25 °C
```

Use `convertQuantity(q, unit)` for conversions without display rounding. A unit-bearing
result exposes its magnitude through `q.toNumber()`. Use `1` to convert a dimensionless ratio to its scalar
value. Use `ΔK` or `Δ°C` (also `delta_K` or `delta_degC`) for temperature differences. Standalone
`K` and `°C` denote absolute temperatures. A temperature factor in a compound unit has
interval scale, as in `W/(m·°C)`. Use `addTemperatureDelta` for temperature addition.

Formatting defaults to fixed notation and rounds to three significant figures. It removes
redundant fractional zeros unless a precision is supplied explicitly. Use engineering or
scientific notation when whole-number trailing zeros would make significant figures ambiguous.
The notation validators require an explicit power of ten. For zero they accept an exponent of
zero. Binary floating-point conversion between Celsius and Kelvin can lose relative precision
near the zero of either scale due to the 273.15 K offset.
