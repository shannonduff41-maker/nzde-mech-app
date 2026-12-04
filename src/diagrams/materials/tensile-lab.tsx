import styles from './tensile-lab.module.css';
import {
  checkTensileMeasurement,
  fitRowCount,
  measureTensileTrial,
  simulateTensileTrial,
  tensileMaterials,
  tensileMeasurements,
  tensileNames,
} from './tensile-model';
import { useTensileDraft } from './use-tensile-draft';
import { Diagram } from '../diagram';
import { Dot, Line, Trace, WorldLabel, valueText } from '../drawing';

import type { DiagramMode } from '../theme';

/** An offline tensile experiment with reproducible, measured data and local formative marking. */
export function TensileLab({
  seed,
  mode,
}: {
  seed: number;
  mode: DiagramMode;
}) {
  const [draft, setDraft] = useTensileDraft(seed);
  const { material, trialNumber, converted, detail, responses, checked } =
    draft;
  const trial = simulateTensileTrial(material, (seed + trialNumber - 1) >>> 0);
  const results = measureTensileTrial(trial);
  const yieldName =
    material === 'steel' ? 'Upper yield stress' : '0.2% proof stress';
  const rows = detail
    ? trial.rows.slice(0, material === 'steel' ? 10 : 12)
    : trial.rows;
  const points = rows.map(({ extension, load }, i) => ({
    x: converted ? (100 * extension) / trial.length : extension,
    y: converted ? (results.points[i]?.y ?? 0) : load,
  }));
  const maxX = Math.max(...points.map(({ x }) => x));
  const maxY = Math.ceil(Math.max(...points.map(({ y }) => y)) / 10) * 10;
  const project = (x: number, y: number) => ({
    x: (10 * x) / maxX,
    y: (5 * y) / maxY,
  });
  const xLabel = converted ? 'Engineering strain (%)' : 'Extension (mm)';
  const yLabel = converted ? 'Engineering stress (MPa)' : 'Load (kN)';

  return (
    <div className={styles.lab}>
      <p className={styles.controls}>
        <label>
          Material{' '}
          <select
            value={material}
            onChange={(event) => {
              const selected = tensileMaterials.find(
                (entry) => entry === event.target.value,
              );
              if (selected) {
                setDraft({
                  ...draft,
                  material: selected,
                  responses: {},
                  checked: false,
                });
              }
            }}
          >
            {tensileMaterials.map((entry) => (
              <option key={entry} value={entry}>
                {tensileNames[entry]}
              </option>
            ))}
          </select>
        </label>{' '}
        <button
          type="button"
          onClick={() => {
            setDraft({
              ...draft,
              trialNumber: trialNumber === 0xffffffff ? 1 : trialNumber + 1,
              responses: {},
              checked: false,
            });
          }}
        >
          Run next specimen
        </button>
      </p>
      <p role="status">
        Trial {trialNumber} · {tensileNames[material]}. Original gauge length{' '}
        {trial.length} mm and diameter {trial.diameter} mm. After fracture, the
        fitted halves measure {trial.finalLength} mm between gauge marks and{' '}
        {trial.finalDiameter} mm at the neck.
      </p>
      <p className={styles.controls}>
        <label>
          <input
            type="checkbox"
            checked={converted}
            onChange={(event) => {
              setDraft({ ...draft, converted: event.target.checked });
            }}
          />{' '}
          Convert to stress and strain
        </label>{' '}
        <label>
          <input
            type="checkbox"
            checked={detail}
            onChange={(event) => {
              setDraft({ ...draft, detail: event.target.checked });
            }}
          />{' '}
          Magnify the early readings
        </label>
      </p>
      <Diagram
        title={
          converted
            ? 'Measured engineering stress–strain curve'
            : 'Measured load–extension curve'
        }
        description={`${tensileNames[material]}, trial ${String(trialNumber)}. ${yLabel} against ${xLabel.toLowerCase()}. ${detail ? 'Early readings only.' : 'The trace ends at fracture under load.'} Read all plotted measurements in the table.`}
        world={{ x: 0, y: 0, width: 10, height: 5 }}
        padding={42}
        width={550}
        height={350}
        mode={mode}
      >
        {[0, 0.5, 1].map((fraction) => (
          <g key={fraction}>
            <Line
              from={project(0, maxY * fraction)}
              to={project(maxX, maxY * fraction)}
              grid={fraction > 0}
            />
            <Line
              from={project(maxX * fraction, 0)}
              to={project(maxX * fraction, maxY)}
              grid={fraction > 0}
            />
            <WorldLabel
              at={project(0, maxY * fraction)}
              dx={-22}
              text={valueText(maxY * fraction)}
            />
            <WorldLabel
              at={project(maxX * fraction, 0)}
              dy={15}
              text={valueText(maxX * fraction)}
            />
          </g>
        ))}
        <WorldLabel at={project(maxX / 2, maxY)} dy={-14} text={yLabel} />
        <WorldLabel at={project(maxX / 2, 0)} dy={33} text={xLabel} />
        <Trace points={points.map(({ x, y }) => project(x, y))} />
        {points.map(({ x, y }) => (
          <Dot key={x} at={project(x, y)} />
        ))}
        {checked && converted && detail && material === 'aluminium' && (
          <>
            <Line
              from={project(0.2, results.intercept)}
              to={project(100 * results.yieldPoint.x, results.yieldStress)}
              dashed
            />
            <Dot
              at={project(100 * results.yieldPoint.x, results.yieldStress)}
              open
            />
          </>
        )}
      </Diagram>
      <details className={styles.table}>
        <summary>Show data table</summary>
        <table>
          <caption>
            {detail ? 'Early measured readings' : 'All measured readings'}
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-label="Reading">
                No.
              </th>
              <th scope="col">{xLabel}</th>
              <th scope="col">{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {points.map(({ x, y }, index) => (
              <tr key={x}>
                <th scope="row">{index + 1}</th>
                <td>{converted ? Number(x.toPrecision(7)) : x}</td>
                <td>{converted ? Number(y.toPrecision(7)) : y}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p>
        Take tension and extension as positive. Divide load by the original area
        and extension by the original gauge length. Fit a straight line with a
        free intercept to readings 1–{fitRowCount}. Use strain as a ratio for
        the fit. If you use the percent column, divide each value by 100 first.
      </p>
      <p>
        {material === 'steel'
          ? 'Read the upper yield peak before the load drops. It occurs at the last point before the yield plateau.'
          : 'Shift the fitted line right by 0.002 strain. Interpolate where it first crosses the measured curve. The dashed line appears on the magnified stress–strain plot after checking.'}{' '}
        Find the maximum engineering stress. Use the post-fracture measurements
        for the two percentages.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setDraft({ ...draft, checked: true });
        }}
      >
        {tensileMeasurements.map(({ key, label }) => (
          <p key={key}>
            <label className={styles.answer}>
              {key === 'yieldStress' ? `${yieldName} (MPa)` : label}{' '}
              <input
                type="text"
                inputMode="decimal"
                value={responses[key] ?? ''}
                size={10}
                onChange={(event) => {
                  setDraft({
                    ...draft,
                    responses: { ...responses, [key]: event.target.value },
                    checked: false,
                  });
                }}
              />
            </label>
          </p>
        ))}
        <button type="submit">Check lab results</button>
      </form>
      {checked && (
        <div role="status">
          <ul>
            {tensileMeasurements.map(({ key, label, tolerance }) => {
              const response = Number(responses[key]);
              const model = results[key];
              const correct = checkTensileMeasurement(
                response,
                model,
                tolerance,
              );
              return (
                <li key={key}>
                  {key === 'yieldStress' ? yieldName : label}{' '}
                  {correct ? '✓ Within tolerance.' : 'Review your calculation.'}{' '}
                  Model {model.toPrecision(3)} (±{tolerance * 100}%).
                </li>
              );
            })}
          </ul>
          <p>
            For the fit, use the slope from paired linear regression (STAT,
            A+BX, result B), or divide the sum of cross-deviations by the sum of
            squared strain deviations. Divide the slope in MPa by 1000 to
            express E in GPa.
          </p>
        </div>
      )}
    </div>
  );
}
