import { describe, expect, it } from 'vitest';
import { RENDER_CONFIG, qualityPreset, resolveGraphicsQuality } from './graphicsQuality';

describe('automatic graphics profile', () => {
  it('honors explicit presets unchanged', () => {
    expect(resolveGraphicsQuality('low')).toBe('low');
    expect(resolveGraphicsQuality('high', { cores: 2, coarsePointer: true })).toBe('high');
  });
  it('reduces effects for low-core, low-memory and touch-only devices', () => {
    expect(resolveGraphicsQuality('auto', { cores: 4 })).toBe('low');
    expect(resolveGraphicsQuality('auto', { memoryGiB: 4 })).toBe('low');
    expect(resolveGraphicsQuality('auto', { coarsePointer: true })).toBe('low');
  });
  it('uses medium when the browser hides hardware signals', () =>
    expect(resolveGraphicsQuality('auto')).toBe('medium'));
  it('usa alta en una PC de escritorio capaz, con resolución y sombras completas', () => {
    const pc = { cores: 16, memoryGiB: 8, coarsePointer: false };
    expect(resolveGraphicsQuality('auto', pc)).toBe('high');
    expect(qualityPreset('auto', pc)).toMatchObject({ graphicsQuality: 'auto', internalResolution: 1, shadows: true });
    expect(qualityPreset('auto', { cores: 4 })).toMatchObject({ internalResolution: 0.5, rain: false });
  });
  it('pide la GPU de alto rendimiento', () => expect(RENDER_CONFIG.powerPreference).toBe('high-performance'));
});
