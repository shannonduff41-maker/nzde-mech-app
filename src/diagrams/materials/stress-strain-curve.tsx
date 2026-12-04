import { materialCurves } from './stress-strain';
import { Diagram } from '../diagram';
import { Dot, Line, Trace, WorldLabel, valueText } from '../drawing';

import type { MaterialKind } from './stress-strain';
import type { Point } from '../geometry';
import type { DiagramMode } from '../theme';

function CurvePanel({
  baseline,
  maxStrain,
  maxStress,
  points,
  detail,
}: {
  baseline: number;
  maxStrain: number;
  maxStress: number;
  points: readonly Point[];
  detail?: boolean;
}) {
  const p = ({ x, y }: Point) => ({
    x: (10 * x) / maxStrain,
    y: baseline + (3.7 * y) / maxStress,
  });
  return (
    <>
      {[0, 0.5, 1].map((fraction) => {
        const x = 10 * fraction;
        const y = baseline + 3.7 * fraction;
        return (
          <g key={fraction}>
            <Line from={{ x: 0, y }} to={{ x: 10, y }} grid={fraction !== 0} />
            <Line
              from={{ x, y: baseline }}
              to={{ x, y: baseline + 3.7 }}
              grid={fraction !== 0}
            />
            <WorldLabel
              at={{ x: 0, y }}
              dx={-19}
              text={valueText(maxStress * fraction)}
            />
            <WorldLabel
              at={{ x, y: baseline }}
              dy={15}
              text={valueText(maxStrain * fraction * 100)}
            />
          </g>
        );
      })}
      <WorldLabel
        at={{ x: 5, y: baseline + 3.7 }}
        dy={-13}
        text={detail ? 'Yield detail (MPa)' : 'Engineering stress (MPa)'}
      />
      <WorldLabel at={{ x: 5, y: baseline }} dy={32} text="Strain (%)" />
      <Trace points={points.map(p)} />
    </>
  );
}

/** Show an illustrative engineering stress–strain curve and magnify yielding when applicable. */
export function StressStrainCurve({
  material,
  quiz = false,
  mode = 'light',
}: {
  material: MaterialKind;
  quiz?: boolean;
  mode?: DiagramMode;
}) {
  const { name, points, ultimate, fracture, detail, explanation } =
    materialCurves[material];
  const fullX = fracture.x > 0.01 ? Math.ceil(fracture.x * 20) / 20 : 0.004;
  const stress = Math.ceil(ultimate.y / 100) * 100;
  const fullY = detail ? 6.4 : 0;
  const full = ({ x, y }: Point) => ({
    x: (10 * x) / fullX,
    y: fullY + (3.7 * y) / stress,
  });
  const title = `${name} stress–strain curve`;
  const description = `Illustrative engineering tensile curve for ${name.toLowerCase()}, with stress in MPa and strain in percent. ${explanation} Ultimate tensile strength ${valueText(ultimate.y)} MPa. Fracture at ${valueText(fracture.x * 100)}% strain.${detail ? ` The second plot magnifies yielding. ${detail.features.map(({ label, point }) => `${label} at ${valueText(point.y)} MPa.`).join(' ')}` : ''}`;
  const small = (point: Point) => ({
    x: (10 * point.x) / (detail?.limit ?? 1),
    y: (3.7 * point.y) / stress,
  });
  const visible = detail ? points.filter(({ x }) => x <= detail.limit) : [];
  const last = visible.at(-1);
  const next = detail && points.find(({ x }) => x > detail.limit);
  const detailPoints =
    detail && last && next
      ? [
          ...visible,
          {
            x: detail.limit,
            y:
              last.y +
              ((next.y - last.y) * (detail.limit - last.x)) / (next.x - last.x),
          },
        ]
      : visible;
  const lettered = quiz && material === 'mild-steel';
  return (
    <Diagram
      title={title}
      description={
        lettered
          ? 'Lettered tensile curve. In the enlargement, A marks the straight initial segment, B its first peak and C the branch after the drop. In the full trace, D is the highest point, E the falling segment and F the last recorded point.'
          : description
      }
      world={{ x: 0, y: 0, width: 10, height: detail ? 10.1 : 3.7 }}
      height={detail ? 735 : 350}
      padding={42}
      mode={mode}
    >
      <CurvePanel
        baseline={fullY}
        maxStrain={fullX}
        maxStress={stress}
        points={points}
      />
      <Dot at={full(ultimate)} />
      <WorldLabel
        at={full(ultimate)}
        dy={ultimate === fracture ? 14 : -12}
        text={lettered ? 'D' : ultimate === fracture ? 'Fracture' : 'UTS'}
      />
      {ultimate !== fracture && (
        <>
          <Dot at={full(fracture)} open />
          <WorldLabel
            at={full(fracture)}
            dx={-6}
            dy={16}
            text={lettered ? 'F' : 'Fracture'}
          />
        </>
      )}
      {lettered && (
        <WorldLabel at={full({ x: 0.202, y: 384 })} dy={-13} text="E" />
      )}
      {detail && (
        <>
          <CurvePanel
            baseline={0}
            maxStrain={detail.limit}
            maxStress={stress}
            points={detailPoints}
            detail
          />
          {detail.offset && (
            <>
              <Line
                from={small({ x: detail.offset.intercept, y: 0 })}
                to={small({
                  x: detail.offset.intercept + stress / detail.offset.modulus,
                  y: stress,
                })}
                dashed
              />
              <WorldLabel
                at={small({ x: detail.offset.intercept, y: 0 })}
                dy={-11}
                text="0.2%"
              />
            </>
          )}
          {lettered && (
            <>
              <WorldLabel
                at={small({ x: 0.0007, y: 140 })}
                dx={11}
                dy={12}
                text="A"
              />
              <WorldLabel
                at={small(detail.features[0]?.point ?? { x: 0, y: 0 })}
                dy={-14}
                text="B"
              />
              <WorldLabel at={small({ x: 0.009, y: 254 })} dy={-12} text="C" />
            </>
          )}
          {!lettered &&
            detail.features.map(({ label, point, side }) => {
              const at = small(point);
              return (
                <g key={label}>
                  <Dot at={at} />
                  <Line
                    from={at}
                    to={{
                      x: at.x + 0.85,
                      y:
                        at.y + 0.53 * side * (label === 'Lower yield' ? -1 : 1),
                    }}
                  />
                  <WorldLabel
                    at={{
                      x: at.x + 0.85,
                      y:
                        at.y + 0.53 * side * (label === 'Lower yield' ? -1 : 1),
                    }}
                    dx={30}
                    dy={side * -8}
                    text={label}
                  />
                </g>
              );
            })}
        </>
      )}
    </Diagram>
  );
}
