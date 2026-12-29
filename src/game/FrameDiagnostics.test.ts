import { describe, expect, it } from 'vitest';
import { FrameDiagnostics, formatDiagnostics } from './FrameDiagnostics';

const run = (ms: (i: number) => number, frames: number) => {
  const s = new FrameDiagnostics();
  let t = 100;
  s.add(t);
  for (let i = 0; i < frames; i++) s.add((t += ms(i)));
  return s.read('WebGL', null, 0)!;
};
describe('medición de cuadros', () => {
  it('informa la frecuencia real a 60, 120, 144 y 240 Hz', () => {
    for (const hz of [60, 120, 144, 240]) expect(run(() => 1000 / hz, hz * 6).fps).toBeCloseTo(hz, 0);
  });
  it('el 1% low deja ver los tirones que el promedio esconde', () => {
    const s = run((i) => (i % 50 ? 1000 / 144 : 50), 600);
    expect(s.fps).toBeGreaterThan(120);
    expect(s.low1Fps).toBeCloseTo(20, 0);
  });
  it('ignora el salto al volver de otra pestaña', () =>
    expect(run((i) => (i === 100 ? 30000 : 1000 / 144), 900).low1Fps).toBeCloseTo(144, 0));
  it('cabe en una línea, con o sin datos', () => {
    expect(formatDiagnostics({ fps: 143.6, low1Fps: 120.2, frameMs: 6.96, latencyMs: 73.4 }, true)).toBe(
      'FPS 144 | 1% low 120 | 7.0 ms | RTT 73 ms',
    );
    expect(formatDiagnostics({ latencyMs: 73 }, false)).toBe('FPS – | 1% low – | – ms | RTT –');
  });
});
