interface CartesianPoint {
  x: number;
  y: number;
}

export type AreaPart = { hole?: boolean } & (
  | { kind: 'rectangle'; x: number; y: number; width: number; height: number }
  | { kind: 'circle'; x: number; y: number; radius: number }
  | {
      kind: 'triangle';
      vertices: readonly [CartesianPoint, CartesianPoint, CartesianPoint];
    }
);

/** Get signed area and first moments for non-overlapping solids and contained, disjoint holes. */
export function areaCentroid(parts: readonly AreaPart[]) {
  let area = 0;
  let firstX = 0;
  let firstY = 0;
  for (const part of parts) {
    let size: number;
    let x: number;
    let y: number;
    switch (part.kind) {
      case 'rectangle':
        size = part.width * part.height;
        x = part.x + part.width / 2;
        y = part.y + part.height / 2;
        break;
      case 'circle':
        size = Math.PI * part.radius ** 2;
        ({ x, y } = part);
        break;
      case 'triangle': {
        const [a, b, c] = part.vertices;
        size =
          Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
        x = (a.x + b.x + c.x) / 3;
        y = (a.y + b.y + c.y) / 3;
        break;
      }
    }
    const signed = part.hole ? -size : size;
    area += signed;
    firstX += x * signed;
    firstY += y * signed;
  }
  return {
    area,
    x: area === 0 ? 0 : firstX / area,
    y: area === 0 ? 0 : firstY / area,
  };
}

export interface ProjectileLaunch {
  height: number;
  vx: number;
  vy: number;
  gravity?: number;
}

/** Model constant downward gravity without drag, in metres and seconds, above level ground. */
export function projectileMotion({
  height,
  vx,
  vy,
  gravity = 9.81,
}: ProjectileLaunch) {
  const speed = Math.sqrt(vy ** 2 + 2 * gravity * height);
  // Rationalise the positive root for downward launches to avoid cancellation.
  const duration =
    vy < 0 ? (2 * height) / (speed - vy) : (vy + speed) / gravity;
  const at = (time: number) => ({
    x: vx * time,
    y: height + time * (vy - (gravity * time) / 2),
  });
  return {
    duration,
    at,
    apex: at(Math.max(0, vy / gravity)),
    landing: { x: vx * duration, y: 0 },
  };
}

export interface VelocityKnot {
  time: number;
  velocity: number;
}

/** Integrate strictly time-ordered knots with uniform acceleration per segment. */
export function velocityGraph(knots: readonly VelocityKnot[]) {
  let distance = 0;
  let displacement = 0;
  const segments = knots.slice(1).flatMap((end, index) => {
    const start = knots[index];
    if (!start) return [];
    const dt = end.time - start.time;
    const a = start.velocity;
    const b = end.velocity;
    const signedArea = (dt * (a + b)) / 2;
    distance +=
      a * b < 0
        ? (dt * (a * a + b * b)) / (2 * Math.abs(b - a))
        : Math.abs(signedArea);
    displacement += signedArea;
    return [{ acceleration: (b - a) / dt, displacement: signedArea }];
  });
  return { displacement, distance, segments };
}

export interface MovingMass {
  mass: number;
  velocity: number;
}

/** Apply conservation of momentum and the relative-speed restitution law in one dimension. */
export function collisionVelocities(
  a: MovingMass,
  b: MovingMass,
  restitution: number,
) {
  const mass = a.mass + b.mass;
  const common = (a.mass * a.velocity + b.mass * b.velocity) / mass;
  const relative = restitution * (a.velocity - b.velocity);
  return {
    a: common - (b.mass * relative) / mass,
    b: common + (a.mass * relative) / mass,
  };
}
