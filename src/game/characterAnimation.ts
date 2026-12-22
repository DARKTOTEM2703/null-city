import type { AvatarChoice } from './sessionTypes';

export type Facing = 'down' | 'up' | 'left' | 'right';

const directionRow: Record<Facing, number> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3,
};

/** Walk and idle atlases use one eight-frame row for each of four facings. */
export function animationFrames(facing: Facing): number[] {
  const row = directionRow[facing];
  const start = row * 8;
  return Array.from({ length: 8 }, (_, index) => start + index);
}

export function facingFromVector(dx: number, dy: number, previous: Facing): Facing {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return previous;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export function animationKey(avatar: AvatarChoice, facing: Facing, moving: boolean): string {
  return `${avatar}-${moving ? 'walk' : 'idle'}-${facing}`;
}

/** Advance one gait frame for each fixed amount of actual world travel. */
export function walkFrameIndex(distance: number, stridePerFrame = 15): number {
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  return Math.floor(distance / stridePerFrame) % 8;
}

export function walkFrameAtDistance(facing: Facing, distance: number, stridePerFrame = 15): number {
  return directionRow[facing] * 8 + walkFrameIndex(distance, stridePerFrame);
}


/** Escala de los protagonistas. Antes .27 los hacía diminutos frente al mobiliario dibujado. */
export const AVATAR_SCALE = 0.4;
