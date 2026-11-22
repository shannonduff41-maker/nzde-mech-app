import { beamSectionAt } from '../../engine/beam';
import { useDiagram } from '../diagram-context';
import { Line, WorldLabel, valueText } from '../drawing';
import { coordinates } from '../geometry';

import type { analyseBeam } from '../../engine/beam';

type BeamAnalysis = ReturnType<typeof analyseBeam>;

/** Draw exact shear jumps and quadratic bending segments at the beam’s horizontal scale. */
export function BeamPlots({
  length,
  analysis,
}: {
  length: number;
  analysis: BeamAnalysis;
}) {
  const { map, theme } = useDiagram();
  const { sections, extrema } = analysis;
  return (
    <>
      {sections.map(({ from }) => (
        <Line
          key={from}
          from={{ x: from, y: -length * 0.36 }}
          to={{ x: from, y: -length * 1.0 }}
          dashed
        />
      ))}
      <Line
        from={{ x: length, y: -length * 0.36 }}
        to={{ x: length, y: -length * 1.0 }}
        dashed
      />
      {(['shear', 'moment'] as const).map((kind) => {
        const shear = kind === 'shear';
        const min = shear ? extrema.shearMin : extrema.momentMin;
        const max = shear ? extrema.shearMax : extrema.momentMax;
        const baseline = length * (shear ? -0.56 : -0.92);
        const amplitude = Math.max(max.value, -min.value) || 1;
        const sign = shear ? 1 : -1;
        const y = (value: number) =>
          baseline + (sign * length * 0.108 * value) / amplitude;
        const p = (x: number, value: number) =>
          coordinates(map({ x, y: y(value) }));
        const trace = sections
          .map((section) => {
            const { from, to } = section;
            const end = beamSectionAt(section, to);
            const initial = section[kind];
            const control = initial + (section.shear * (to - from)) / 2;
            return shear
              ? `L ${p(from, initial)} L ${p(to, end.shear)}`
              : `L ${p(from, initial)} Q ${p((from + to) / 2, control)} ${p(to, end.moment)}`;
          })
          .join(' ');
        return (
          <g key={kind}>
            <path
              d={`M ${p(0, 0)} ${trace} L ${p(length, 0)}`}
              fill={theme.forceLoadFill}
              stroke={theme.ink}
              strokeWidth={theme.stroke.medium}
            />
            <Line
              from={{ x: 0, y: baseline }}
              to={{ x: length, y: baseline }}
            />
            <WorldLabel at={{ x: 0, y: baseline }} text="0" dx={-11} />
            <WorldLabel
              at={{ x: length / 2, y: baseline + length * 0.16 }}
              text={
                shear ? 'Shear (kN) · + up' : 'Moment (kN·m) · + sagging down'
              }
            />
            {[min, max]
              .filter(({ value }) => value !== 0)
              .map(({ at, value }) => (
                <WorldLabel
                  key={value}
                  at={{ x: at, y: y(value) }}
                  text={valueText(value)}
                  dx={at < length * 0.12 ? 17 : at > length * 0.88 ? -19 : 0}
                  dy={sign * value > 0 ? -10 : 11}
                />
              ))}
          </g>
        );
      })}
    </>
  );
}
