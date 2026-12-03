import { useState } from 'react';

import { BeamPlots } from './beam-plots';
import { DiagramData } from './diagram-data';
import { Line, WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import styles from './mechanics.module.css';
import { RangeHandle } from './range-handle';
import {
  analyseBeam,
  beamDistributedLoads,
  beamReactions,
  beamSectionAt,
} from '../../engine/beam';
import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Beam } from '../primitives/beam';
import { ForceArrow } from '../primitives/force-arrow';
import { Support } from '../primitives/support';

import type { BeamModel } from '../../engine/beam';
import type { DiagramMode } from '../theme';

interface BeamLoadsProps {
  model: BeamModel;
  /** Show internal shear and bending, positive shear up and positive sagging down. */
  plots?: boolean;
  /** Enable moving the selected point load. Step is measured in metres. */
  interactive?: {
    pointIndex: number;
    step?: number;
    onChange?: (model: BeamModel) => void;
  };
  /** Set false to show the support symbols and conceal the computed reactions. */
  showReactions?: boolean;
  /** Dimension the support and load stations when they are needed for a calculation. */
  showLoadStations?: boolean;
  /** Put point load labels above the arrow to leave distribution labels clear. */
  pointLabelsAbove?: boolean;
  mode?: DiagramMode;
}

function Distribution({
  from,
  to,
  rate,
  height,
  base,
  weight,
}: {
  from: number;
  to: number;
  rate: number;
  height: number;
  base: number;
  weight: boolean;
}) {
  const { map, theme, scale } = useDiagram();
  const start = map({ x: from, y: height });
  const count = Math.max(2, Math.floor(((to - from) * scale) / 24) + 1);
  return (
    <>
      <rect
        x={start.x}
        y={start.y}
        width={(to - from) * scale}
        height={(height - base) * scale}
        fill={theme.forceLoadFill}
      />
      <Line
        from={{ x: from, y: height }}
        to={{ x: to, y: height }}
        dashed={weight}
      />
      {Array.from({ length: count }, (_, index) => {
        const x = from + ((to - from) * index) / (count - 1);
        const [start, end] = rate > 0 ? [height, base] : [base, height];
        return (
          <ForceArrow key={index} from={{ x, y: start }} to={{ x, y: end }} />
        );
      })}
      <WorldLabel
        at={{ x: (from + to) / 2, y: height }}
        dy={-11}
        text={`${weight ? 'Weight ' : ''}${valueText(Math.abs(rate))} kN/m`}
      />
    </>
  );
}

/** Draw vertical loads on a pin–roller beam. Positive load inputs act downwards. */
export function BeamLoads({
  model,
  plots = false,
  interactive,
  showReactions = true,
  showLoadStations = false,
  pointLabelsAbove = false,
  mode = 'light',
}: BeamLoadsProps) {
  const [edit, setEdit] = useState<{ input: BeamModel; model: BeamModel }>();
  const current = edit?.input === model ? edit.model : model;
  const { length, points } = current;
  const { a, b } = current.supports ?? { a: 0, b: length };
  const selected = interactive && points[interactive.pointIndex];
  const analysis = plots ? analyseBeam(current) : undefined;
  const reactions = analysis?.reactions ?? beamReactions(current);
  const depth = length * 0.066;
  const udls = beamDistributedLoads(current)
    .map((load, index) => ({
      ...load,
      weight: index === current.distributed.length,
    }))
    .filter(({ rate }) => rate !== 0);
  const pressure = Math.max(...udls.map(({ rate }) => Math.abs(rate)), 1);
  const forceScale =
    (length * 0.18) /
    Math.max(
      1,
      Math.abs(reactions.a),
      Math.abs(reactions.b),
      ...points.map(({ force }) => Math.abs(force)),
    );
  const loadTops = udls.map(({ rate }, index) => {
    const base = depth / 2 + index * length * 0.19;
    return {
      base,
      height: base + length * (0.07 + (0.05 * Math.abs(rate)) / pressure),
    };
  });
  const tops = Math.max(depth / 2, ...loadTops.map(({ height }) => height));
  const handleY = tops + length * (pointLabelsAbove ? 0.32 : 0.16);
  const direction = (force: number) =>
    force > 0 ? 'upwards' : force < 0 ? 'downwards' : 'zero';
  const labelledForce = (value: number, unit: string, up: boolean) =>
    `${valueText(Math.abs(value))} ${unit}${value === 0 ? '' : up ? ' up' : ' down'}`;
  function move(at: number) {
    if (!interactive) return;
    const edited = {
      ...current,
      points: points.map((load, index) =>
        index === interactive.pointIndex ? { ...load, at } : load,
      ),
    };
    setEdit({ input: model, model: edited });
    interactive.onChange?.(edited);
  }
  const descriptions = [
    `Simply supported beam, ${valueText(length)} m long. The pin at A is ${valueText(a)} m and the roller at B is ${valueText(b)} m from the left end.`,
    ...points.map(
      ({ at, force }) =>
        `${valueText(Math.abs(force))} kN point load ${force < 0 ? 'upwards' : 'downwards'} at ${valueText(at)} m.`,
    ),
    ...current.distributed.map(
      ({ from, to, rate }) =>
        `${valueText(Math.abs(rate))} kN/m uniformly distributed ${direction(-rate)} from ${valueText(from)} m to ${valueText(to)} m.`,
    ),
    current.selfWeight === undefined
      ? ''
      : `Uniform self-weight of ${valueText(current.selfWeight)} kN/m over the entire beam.`,
    showReactions
      ? `Vertical reactions: A ${valueText(Math.abs(reactions.a))} kN ${direction(reactions.a)}, B ${valueText(Math.abs(reactions.b))} kN ${direction(reactions.b)}. No horizontal load.`
      : '',
    analysis
      ? `Shear is plotted positive up and sagging moment positive down. The bending moment ranges from ${valueText(analysis.extrema.momentMin.value)} kN·m at ${valueText(analysis.extrema.momentMin.at)} m to ${valueText(analysis.extrema.momentMax.value)} kN·m at ${valueText(analysis.extrema.momentMax.at)} m.`
      : '',
  ];
  const fromY = -length * (analysis ? 1.09 : showLoadStations ? 0.61 : 0.51);
  const toY = handleY + length * 0.25;
  const stations = showLoadStations
    ? [
        ...new Set([
          0,
          a,
          b,
          length,
          ...points.map(({ at }) => at),
          ...udls.flatMap(({ from, to }) => [from, to]),
        ]),
      ].sort((first, second) => first - second)
    : [0, length];
  const pointArrows = points
    .filter(({ force }) => force !== 0)
    .map(({ at, force }) => {
      const loaded = { x: at, y: depth / 2 };
      const away = {
        x: at,
        y: handleY + length * 0.065 + Math.abs(force) * forceScale,
      };
      return {
        at,
        away,
        from: force > 0 ? away : loaded,
        to: force > 0 ? loaded : away,
        text: `${valueText(Math.abs(force))} kN`,
        side: -1 as const,
      };
    });
  return (
    <>
      {selected && (
        <p className={styles.readout}>
          Point load position {valueText(selected.at)} m from the left end
        </p>
      )}
      <Diagram
        title="Simply supported beam"
        description={descriptions.filter(Boolean).join(' ')}
        world={{
          x: -length * 0.05,
          y: fromY,
          width: length * 1.1,
          height: toY - fromY,
        }}
        height={Math.round((530 * (toY - fromY)) / length)}
        padding={34}
        mode={mode}
        overlay={
          selected && (
            <RangeHandle
              name="Point load position"
              unit="m from the left end"
              value={selected.at}
              min={0}
              max={length}
              step={interactive.step ?? length / 100}
              from={{ x: 0, y: handleY }}
              to={{ x: length, y: handleY }}
              axis="x"
              onChange={move}
            />
          )
        }
      >
        <Beam from={{ x: 0, y: 0 }} to={{ x: length, y: 0 }} depth={depth} />
        {udls.map((load, index) => {
          const band = loadTops[index];
          return band && <Distribution key={index} {...load} {...band} />;
        })}
        {selected && (
          <Line
            from={{ x: 0, y: handleY }}
            to={{ x: length, y: handleY }}
            dashed
          />
        )}
        {pointLabelsAbove ? (
          pointArrows.map(({ at, away, from, to, text }, index) => (
            <g key={index}>
              <ForceArrow from={from} to={to} />
              <WorldLabel
                at={away}
                dy={-11}
                dx={at < length * 0.1 ? 16 : at > 0.9 * length ? -16 : 0}
                text={text}
              />
            </g>
          ))
        ) : (
          <ForceSet arrows={pointArrows} />
        )}
        {(
          [
            { name: 'A', x: a, reaction: reactions.a, support: 'pin' },
            { name: 'B', x: b, reaction: reactions.b, support: 'roller' },
          ] as const
        ).map(({ name, x, reaction, support }) => {
          const bearing = { x, y: -depth / 2 };
          const away = {
            x,
            y: bearing.y - length * 0.07 - Math.abs(reaction) * forceScale,
          };
          const upwards = reaction >= 0;
          return (
            <g key={name}>
              {showReactions ? (
                reaction === 0 ? (
                  <WorldLabel at={bearing} text={`${name} 0 kN`} dy={15} />
                ) : (
                  <ForceSet
                    arrows={[
                      {
                        from: upwards ? away : bearing,
                        to: upwards ? bearing : away,
                        text: `${name} ${valueText(Math.abs(reaction))} kN`,
                        side: (name === 'A') === upwards ? -1 : 1,
                      },
                    ]}
                  />
                )
              ) : (
                <>
                  <Support at={bearing} kind={support} />
                  <WorldLabel at={bearing} text={name} dy={38} italic={false} />
                </>
              )}
            </g>
          );
        })}
        <Line
          from={{ x: 0, y: -length * (analysis ? 0.29 : 0.43) }}
          to={{ x: length, y: -length * (analysis ? 0.29 : 0.43) }}
        />
        {stations.map((x, index) => (
          <g key={x}>
            <Line
              from={{ x, y: -length * (analysis ? 0.27 : 0.41) }}
              to={{ x, y: -length * (analysis ? 0.31 : 0.45) }}
            />
            <WorldLabel
              at={{ x, y: -length * (analysis ? 0.29 : 0.43) }}
              dy={showLoadStations && index % 2 === 1 ? 25 : 12}
              text={`${valueText(x)} m`}
            />
          </g>
        ))}
        {analysis && <BeamPlots length={length} analysis={analysis} />}
      </Diagram>
      {interactive && (
        <DiagramData
          title="Beam actions and section values"
          columns={['Quantity', 'Position or interval (m)', 'Value']}
          rows={[
            ...points.map(({ at, force }, index) => [
              `Point load ${String(index + 1)}`,
              valueText(at),
              labelledForce(force, 'kN', force < 0),
            ]),
            ...udls.map(({ from, to, rate, weight }) => [
              weight ? 'Self-weight' : 'Distributed load',
              `${valueText(from)} to ${valueText(to)}`,
              labelledForce(rate, 'kN/m', rate < 0),
            ]),
            ...(showReactions
              ? [
                  [
                    'Reaction A',
                    valueText(a),
                    labelledForce(reactions.a, 'kN', reactions.a > 0),
                  ],
                  [
                    'Reaction B',
                    valueText(b),
                    labelledForce(reactions.b, 'kN', reactions.b > 0),
                  ],
                ]
              : []),
            ...(analysis?.sections.flatMap((section) => {
              const end = beamSectionAt(section, section.to);
              return [
                [
                  'Section shear',
                  `${valueText(section.from)} to ${valueText(section.to)}`,
                  `${valueText(section.shear)} to ${valueText(end.shear)} kN`,
                ],
                [
                  'Section moment',
                  `${valueText(section.from)} to ${valueText(section.to)}`,
                  `${valueText(section.moment)} to ${valueText(section.to === length ? 0 : end.moment)} kN·m`,
                ],
              ];
            }) ?? []),
          ]}
        />
      )}
    </>
  );
}
