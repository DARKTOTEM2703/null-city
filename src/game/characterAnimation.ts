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

/** Alto real del dibujo en cada hoja (abajo, arriba, izquierda, derecha). Las hojas no coinciden entre sí:
 *  sin compensar, el personaje se encoge al caminar y crece al abrazarse. */
const DRAWN: Record<
  AvatarChoice,
  { body: number; idle: number[]; walk: number[]; pose: number; feet: number; seat: number }
> = {
  goth: {
    body: 258,
    idle: [257, 258, 258, 256],
    walk: [261, 265, 247, 249],
    pose: 360,
    feet: 367 / 384,
    seat: 358 / 384,
  },
  cyberpunk: {
    body: 250,
    idle: [271, 271, 279, 282],
    walk: [244, 245, 243, 243],
    pose: 360,
    feet: 372 / 384,
    seat: 371 / 384,
  },
};
export const bodyScale = (avatar: AvatarChoice, facing: Facing, moving: boolean) =>
  (AVATAR_SCALE * DRAWN[avatar].body) / DRAWN[avatar][moving ? 'walk' : 'idle'][directionRow[facing]];
/** Poses sociales: escala y altura a la que el dibujo toca el piso (para que no quede en el aire). */
export const SIT_FRAME = 5;
export const poseFit = (avatar: AvatarChoice, frame: number) => ({
  scale: (AVATAR_SCALE * DRAWN[avatar].body) / DRAWN[avatar].pose,
  originY: frame === SIT_FRAME ? DRAWN[avatar].seat : DRAWN[avatar].feet,
});
