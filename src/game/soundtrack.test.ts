import { describe, expect, it } from 'vitest';
import { ALERTS, ROUND, makeRound } from '../story/alerts';
import { SCORES, levels } from './soundtrack';

describe('música', () => {
  it('cada lugar tiene su tema, con cuatro compases completos y en registro audible', () => {
    for (const [name, s] of Object.entries(SCORES)) {
      expect(s.chords, name).toHaveLength(4);
      expect(s.lead, name).toHaveLength(32);
      for (const n of [...s.chords.flat(), ...s.lead.filter(Boolean)]) {
        expect(n, name).toBeGreaterThanOrEqual(33);
        expect(n, name).toBeLessThanOrEqual(84);
      }
    }
    expect(new Set(Object.values(SCORES).map((s) => s.lead.join())).size).toBe(Object.keys(SCORES).length);
  });
  it('el volumen general en cero calla todo', () =>
    expect(levels({ masterVolume: 0, musicVolume: 100, effectsVolume: 100, ambientVolume: 100 })).toEqual({
      music: 0,
      rain: 0,
      cue: 0,
    }));
});
describe('avisos de Eco', () => {
  it('toda ronda mezcla los dos tipos sin repetir', () => {
    for (let seed = 0; seed < 300; seed++) {
      const r = makeRound(seed),
        loud = r.filter((a) => a.wake).length;
      expect(new Set(r.map((a) => a.id)).size).toBe(ROUND);
      expect(loud).toBeGreaterThanOrEqual(2);
      expect(loud).toBeLessThanOrEqual(3);
    }
  });
  it('cada aviso explica su razón', () => {
    for (const a of ALERTS) {
      expect(a.why.length, a.id).toBeGreaterThan(30);
      expect(a.text.length, a.id).toBeLessThanOrEqual(90);
    }
  });
});
