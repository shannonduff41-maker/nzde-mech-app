import { useId, useState } from 'react';

import { DiagramData } from './diagram-data';
import { Dot, Line, Trace, WorldLabel, valueText } from '../drawing';
import styles from './mechanics.module.css';
import { RangeHandle } from './range-handle';
import { velocityGraph } from '../../engine/mechanics';
import { Diagram } from '../diagram';

import type { VelocityKnot } from '../../engine/mechanics';
import type { DiagramMode } from '../theme';

interface GraphEditor {
  minVelocity: number;
  maxVelocity: number;
  velocityStep: number;
  timeStep?: number;
  onChange?: (knots: readonly VelocityKnot[]) => void;
}

function plotLimits(knots: readonly VelocityKnot[], editor?: GraphEditor) {
  const lastTime = knots.at(-1)?.time ?? 1;
  const values = knots.map(({ velocity }) => velocity);
  const min = Math.min(0, editor?.minVelocity ?? 0, ...values);
  const max = Math.max(0, editor?.maxVelocity ?? 0, ...values);
  return { lastTime: lastTime || 1, min, max: min === max ? min + 1 : max };
}

/** Plot a piecewise-linear velocity history and optionally edit each knot with native controls. */
export function VTGraph({
  knots,
  interactive,
  mode = 'light',
}: {
  knots: readonly VelocityKnot[];
  interactive?: GraphEditor;
  mode?: DiagramMode;
}) {
  const id = useId();
  const [requestedIndex, setIndex] = useState(1);
  const [edit, setEdit] = useState<{
    input: readonly VelocityKnot[];
    knots: readonly VelocityKnot[];
  }>();
  const current = edit?.input === knots ? edit.knots : knots;
  const { lastTime, min, max } = plotLimits(current, interactive);
  const index = Math.min(requestedIndex, current.length - 1);
  const selected = current[index];
  const plot = ({ time, velocity }: VelocityKnot) => ({
    x: (10 * time) / lastTime,
    y: (5 * (velocity - min)) / (max - min),
  });
  const currentX = selected ? plot(selected).x : 0;
  const results = velocityGraph(current);
  const step = interactive?.timeStep ?? 0.1;
  const previous = current[index - 1];
  const next = current[index + 1];
  const timeMin = previous ? previous.time + step : 0;
  const timeMax = next ? next.time - step : lastTime;

  function update(knot: VelocityKnot) {
    const changed = current.map((point, i) => (i === index ? knot : point));
    setEdit({ input: knots, knots: changed });
    interactive?.onChange?.(changed);
  }

  return (
    <>
      {interactive && selected && (
        <label className={styles.controls}>
          Point to edit
          <select
            value={index}
            onChange={(event) => {
              setIndex(Number(event.currentTarget.value));
            }}
          >
            {current.map(({ time }, i) => (
              <option
                key={i}
                value={i}
              >{`Point ${String(i + 1)} at ${valueText(time)} s`}</option>
            ))}
          </select>
        </label>
      )}
      {interactive && selected && (
        <p className={styles.readout}>
          Point {index + 1} velocity {valueText(selected.velocity)} m/s
        </p>
      )}
      <Diagram
        title="Velocity–time graph"
        description={`Straight lines join the time and velocity pairs. ${current.map(({ time, velocity }) => `At ${valueText(time)} s the velocity is ${valueText(velocity)} m/s.`).join(' ')} Positive velocity is forwards. The signed area gives displacement ${valueText(results.displacement)} m. The total distance is ${valueText(results.distance)} m.`}
        world={{ x: 0, y: 0, width: 10, height: 5 }}
        height={358}
        padding={43}
        mode={mode}
        overlay={
          interactive &&
          selected && (
            <RangeHandle
              name={`Point ${String(index + 1)} velocity`}
              unit="m/s"
              min={interactive.minVelocity}
              max={interactive.maxVelocity}
              value={selected.velocity}
              step={interactive.velocityStep}
              from={plot({
                time: selected.time,
                velocity: interactive.minVelocity,
              })}
              to={plot({
                time: selected.time,
                velocity: interactive.maxVelocity,
              })}
              axis="y"
              onChange={(velocity) => {
                update({ ...selected, velocity });
              }}
            />
          )
        }
      >
        {[...new Set([min, (min + max) / 2, max, 0])]
          .filter((v) => min <= v && v <= max)
          .sort((a, b) => a - b)
          .map((v) => {
            const { y } = plot({ time: 0, velocity: v });
            return (
              <g key={v}>
                <Line from={{ x: 0, y }} to={{ x: 10, y }} grid={v !== 0} />
                <WorldLabel at={{ x: 0, y }} dx={-19} text={valueText(v)} />
              </g>
            );
          })}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <Line
              from={{ x: 10 * f, y: 0 }}
              to={{ x: 10 * f, y: 5 }}
              grid={f !== 0}
            />
            <WorldLabel
              at={{ x: 10 * f, y: 0 }}
              dy={16}
              text={valueText(lastTime * f)}
            />
          </g>
        ))}
        <WorldLabel at={{ x: 5, y: 5 }} dy={-21} text="Velocity (m/s)" />
        <WorldLabel at={{ x: 5, y: 0 }} dy={36} text="Time (s)" />
        {interactive && selected && (
          <Line
            from={{ x: currentX, y: 0 }}
            to={{ x: currentX, y: 5 }}
            dashed
          />
        )}
        <Trace points={current.map(plot)} />
        {current.map(
          (knot, i) =>
            (!interactive || i !== index) && (
              <Dot key={knot.time} at={plot(knot)} />
            ),
        )}
      </Diagram>
      {interactive && selected && previous && next && timeMax > timeMin && (
        <div className={styles.controls}>
          <label htmlFor={id}>Time at point {index + 1}</label>
          <input
            id={id}
            className={styles.time}
            type="range"
            min={timeMin}
            max={timeMax}
            step={step}
            value={selected.time}
            aria-valuetext={`${valueText(selected.time)} s`}
            onChange={(event) => {
              update({ ...selected, time: event.currentTarget.valueAsNumber });
            }}
          />
          <span aria-hidden="true">{valueText(selected.time)} s</span>
        </div>
      )}
      {interactive && (
        <DiagramData
          title="Velocity, acceleration and displacement"
          columns={[
            'Time (s)',
            'Velocity (m/s)',
            'Acceleration to next point (m/s²)',
            'Displacement to next point (m)',
          ]}
          rows={current.map(({ time, velocity }, i) => {
            const segment = results.segments[i];
            return [
              valueText(time),
              valueText(velocity),
              segment ? valueText(segment.acceleration) : '—',
              segment ? valueText(segment.displacement) : '—',
            ];
          })}
        />
      )}
    </>
  );
}
