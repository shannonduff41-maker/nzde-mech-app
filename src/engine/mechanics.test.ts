import { describe, expect, it } from 'vitest';

import {
  areaCentroid,
  collisionVelocities,
  projectileMotion,
  velocityGraph,
} from './mechanics';

describe('mechanics models', () => {
  it('uses signed areas for cut-outs and actual triangle vertices', () => {
    const out = areaCentroid([
      { kind: 'rectangle', x: 0, y: 0, width: 6, height: 4 },
      {
        kind: 'triangle',
        vertices: [
          { x: 6, y: 0 },
          { x: 8, y: 0 },
          { x: 6, y: 3 },
        ],
      },
      { kind: 'circle', x: 2, y: 1, radius: 1, hole: true },
    ]);
    expect(out.area).toBeCloseTo(27 - Math.PI, 12);
    expect(out.x).toBeCloseTo((72 + 20 - 2 * Math.PI) / (27 - Math.PI), 12);
    expect(out.y).toBeCloseTo((48 + 3 - Math.PI) / (27 - Math.PI), 12);
    expect(areaCentroid([])).toEqual({ area: 0, x: 0, y: 0 });
  });

  it('uses a parabolic flight with a horizontal launch and an exact ground intercept', () => {
    const flight = projectileMotion({ height: 19.62, vx: 3, vy: 0 });
    expect(flight.duration).toBeCloseTo(2, 12);
    expect(flight.landing).toEqual({ x: 6, y: 0 });
    expect(flight.at(1)).toEqual({ x: 3, y: 14.715 });
    expect(flight.apex.y).toBe(19.62);
  });

  it('finds the apex and return time for a vertical launch and supports downwards launch', () => {
    const flight = projectileMotion({ height: 0, vx: 0, vy: 9.81 });
    expect(flight.duration).toBe(2);
    expect(flight.apex).toEqual({ x: 0, y: 4.905 });
    const downward = projectileMotion({ height: 14.715, vx: -2, vy: -9.81 });
    expect(downward.duration).toBeCloseTo(1, 12);
    expect(downward.landing.x).toBeCloseTo(-2, 12);
    expect(projectileMotion({ height: 0, vx: 1, vy: -1 }).duration).toBe(0);
  });

  it('splits distance at zero velocity and keeps displacement signed', () => {
    expect(
      velocityGraph([
        { time: 0, velocity: 4 },
        { time: 6, velocity: -2 },
        { time: 8, velocity: -2 },
      ]),
    ).toEqual({
      displacement: 2,
      distance: 14,
      segments: [
        { acceleration: -1, displacement: 6 },
        { acceleration: 0, displacement: -4 },
      ],
    });
    expect(velocityGraph([{ time: 0, velocity: 0 }]).distance).toBe(0);
  });

  it('conserves momentum for sticking, an elastic rebound and a partially elastic collision', () => {
    const a = { mass: 2, velocity: 4 };
    const b = { mass: 1, velocity: -2 };
    expect(collisionVelocities(a, b, 0)).toEqual({ a: 2, b: 2 });
    expect(collisionVelocities(a, b, 1)).toEqual({ a: 0, b: 6 });
    expect(collisionVelocities(a, b, 0.5)).toEqual({ a: 1, b: 4 });
  });
});
