import { describe, expect, it } from 'vitest';
import {
  AVATAR_SCALE,
  bodyScale,
  poseFit,
  animationFrames,
  animationKey,
  facingFromVector,
  walkFrameAtDistance,
  walkFrameIndex,
} from './characterAnimation';

describe('directional character animation', () => {
  it('maps eight frames to each of the four directions', () => {
    expect(animationFrames('down')).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(animationFrames('up')).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(animationFrames('left')).toEqual([16, 17, 18, 19, 20, 21, 22, 23]);
    expect(animationFrames('right')).toEqual([24, 25, 26, 27, 28, 29, 30, 31]);
  });

  it('keeps the last facing while idle and selects the strongest movement axis', () => {
    expect(facingFromVector(0, 0, 'left')).toBe('left');
    expect(facingFromVector(-1, 0.2, 'down')).toBe('left');
    expect(facingFromVector(0.2, -1, 'down')).toBe('up');
    expect(animationKey('goth', 'up', true)).toBe('goth-walk-up');
    expect(animationKey('cyberpunk', 'left', false)).toBe('cyberpunk-idle-left');
  });

  it('advances the gait by world distance, regardless of render frequency', () => {
    expect(walkFrameIndex(0)).toBe(0);
    expect(walkFrameIndex(14.9)).toBe(0);
    expect(walkFrameIndex(15)).toBe(1);
    expect(walkFrameIndex(120)).toBe(0);
    expect(walkFrameAtDistance('left', 15)).toBe(17);
    expect(walkFrameAtDistance('right', 0)).toBe(24);
  });
});

describe('tamaño constante', () => {
  it('nadie se encoge al caminar ni crece en una pose', () => {
    const drawn = {
      goth: { idle: 257, walk: 261, pose: 360, body: 258 },
      cyberpunk: { idle: 271, walk: 244, pose: 360, body: 250 },
    } as const;
    for (const who of ['goth', 'cyberpunk'] as const) {
      const want = drawn[who].body * AVATAR_SCALE;
      expect(drawn[who].idle * bodyScale(who, 'down', false)).toBeCloseTo(want);
      expect(drawn[who].walk * bodyScale(who, 'down', true)).toBeCloseTo(want);
      expect(drawn[who].pose * poseFit(who, 6).scale).toBeCloseTo(want);
    }
  });
});
