import { z } from 'zod';

import type { Difficulty } from '../../../../src/content/schema/question.ts';
import type { Voxel } from '../../../../src/diagrams/drawing/voxel-projection.ts';
import type { Rng } from '../../../../src/engine/random.ts';

const coordinate = z.int().min(0).max(4);
export const Voxels = z
  .array(
    z.strictObject({
      x: coordinate,
      y: coordinate.max(3),
      z: coordinate.max(3),
    }),
  )
  .min(1)
  .max(80);

export function bounds(voxels: readonly Voxel[]) {
  return {
    width: Math.max(...voxels.map(({ x }) => x)) + 1,
    depth: Math.max(...voxels.map(({ y }) => y)) + 1,
    height: Math.max(...voxels.map(({ z }) => z)) + 1,
  };
}

export function mirror(voxels: readonly Voxel[]) {
  const { width } = bounds(voxels);
  return voxels.map(({ x, y, z }) => ({ x: width - 1 - x, y, z }));
}

export function withoutFeature(voxels: readonly Voxel[]) {
  const { height } = bounds(voxels);
  return voxels.filter(({ z }) => z < height - 1);
}

/** A solid base supports an offset tier and cap. Every column is solid to the ground. */
export function generateSolid(rng: Rng, difficulty: Difficulty): Voxel[] {
  const width = difficulty === 'intro' ? 3 : rng.int(3, 5);
  const depth = difficulty === 'intro' ? 3 : rng.int(3, 4);
  const height = difficulty === 'intro' ? 3 : rng.int(3, 4);
  const tierWidth = rng.int(1, width - 1);
  const tierDepth = rng.int(1, depth - 1);
  const selectedLeft = rng.int(0, width - tierWidth);
  const middle = (width - 1) / 2;
  // Keep the highest cube off the mirror plane so the two isometrics differ.
  const left =
    tierWidth === 1 && selectedLeft === middle
      ? selectedLeft - 1
      : selectedLeft;
  const selectedFront = rng.int(0, depth - tierDepth);
  const challenge = difficulty === 'exam' || difficulty === 'stretch';
  // A tier flush with a viewing face hides the lower edge where it ends behind that face.
  const front = challenge && left + tierWidth < width ? 0 : selectedFront;
  const capX = rng.choice(
    Array.from({ length: tierWidth }, (_, offset) => left + offset).filter(
      (x) => x !== middle,
    ),
  );
  const capY = rng.int(front, front + tierDepth - 1);
  const voxels: Voxel[] = [];
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < depth; y++) {
      const onTier =
        x >= left &&
        x < left + tierWidth &&
        y >= front &&
        y < front + tierDepth;
      const columnHeight = x === capX && y === capY ? height : onTier ? 2 : 1;
      for (let z = 0; z < columnHeight; z++) voxels.push({ x, y, z });
    }
  }
  return voxels;
}
