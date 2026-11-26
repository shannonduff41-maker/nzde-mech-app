import { projectileMotion } from '../../engine/mechanics';
import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { coordinates } from '../geometry';

import type { ProjectileLaunch } from '../../engine/mechanics';
import type { Point } from '../geometry';
import type { DiagramMode } from '../theme';

function Trajectory({
  start,
  control,
  end,
}: {
  start: Point;
  control: Point;
  end: Point;
}) {
  const { map, theme } = useDiagram();
  const p = (point: Point) => coordinates(map(point));
  return (
    <path
      d={`M ${p(start)} Q ${p(control)} ${p(end)}`}
      fill={theme.noPaint}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}

/** Draw a projectile’s ground-relative path and launch velocity, in metres and seconds. */
export function Projectile({
  launch,
  mode = 'light',
}: {
  launch: ProjectileLaunch;
  mode?: DiagramMode;
}) {
  const { height, vx, vy, gravity = 9.81 } = launch;
  const { apex, landing, duration } = projectileMotion(launch);
  const start = { x: 0, y: height };
  const control = { x: (vx * duration) / 2, y: height + (vy * duration) / 2 };
  const span = Math.max(Math.abs(landing.x), apex.y, 1);
  const speed = Math.hypot(vx, vy);
  const scale = speed > 0 ? (span * 0.24) / speed : 0;
  const launchVelocity = { x: vx * scale, y: height + vy * scale };
  const left = Math.min(landing.x, launchVelocity.x, 0);
  const right = Math.max(landing.x, launchVelocity.x, 0);
  const top = Math.max(apex.y, launchVelocity.y);
  const groundFrom = left - span * 0.17;
  const groundTo = right + span * 0.17;
  return (
    <Diagram
      title="Projectile under gravity"
      description={`Motion above level ground with no air resistance. Rightwards and upwards are positive. Launch height ${valueText(height)} m, initial horizontal velocity ${valueText(vx)} m/s and initial vertical velocity ${valueText(vy)} m/s. Gravity is ${valueText(gravity)} m/s² downwards. The highest point is ${valueText(apex.y)} m above ground. After ${valueText(duration)} s the projectile lands at a signed horizontal displacement of ${valueText(landing.x)} m.`}
      world={{
        x: groundFrom,
        y: Math.min(0, launchVelocity.y) - span * 0.16,
        width: groundTo - groundFrom,
        height: top - Math.min(0, launchVelocity.y) + span * 0.33,
      }}
      height={424}
      padding={23}
      mode={mode}
    >
      <Line from={{ x: groundFrom, y: 0 }} to={{ x: groundTo, y: 0 }} />
      <Line from={{ x: 0, y: 0 }} to={start} dashed />
      <Trajectory start={start} control={control} end={landing} />
      <ForceSet
        arrows={[{ from: start, to: launchVelocity, text: 'v₀', side: -1 }]}
      />
      {vy > 0 && duration > 0 && (
        <>
          <Dot at={apex} open />
          <WorldLabel at={apex} text="Apex" dy={-16} />
        </>
      )}
      <Dot at={start} />
      {duration > 0 && (vx !== 0 || height > 0) && <Dot at={landing} />}
      <WorldLabel
        at={start}
        text={
          vx === 0 && height === 0 && duration > 0
            ? 'Launch and landing'
            : 'Launch'
        }
        dx={vx < 0 ? 29 : vx === 0 && height === 0 && duration > 0 ? 0 : -29}
        dy={vx === 0 && height === 0 ? 18 : 15}
      />
      {height > 0 && (
        <WorldLabel
          at={{ x: 0, y: height / 2 }}
          dx={vx < 0 ? 28 : -28}
          text={`${valueText(height)} m`}
        />
      )}
      {duration > 0 && (vx !== 0 || height > 0) && (
        <WorldLabel at={landing} text="Landing" dy={18} />
      )}
      <WorldLabel at={{ x: groundTo, y: 0 }} text="Ground" dx={-3} dy={-12} />
    </Diagram>
  );
}
