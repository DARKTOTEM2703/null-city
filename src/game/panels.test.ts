import { describe, expect, it } from 'vitest';
import { STOPS } from '../security/stops';
import { FINALE_MISSION } from '../story/finale';
import { KEEPSAKES, keepsakesFor } from '../story/keepsakes';
import { itemViews, toggled, type HomeState } from './homeItems';
import { pointsOf, toPercent } from './mapPoints';

const home: HomeState = {
  room: 'ABCD',
  furnitureId: 'sofa-basic',
  lightingId: 'lamp-cyan',
  petStyle: 'bot-cyan',
  coins: 7,
  unlocks: ['lamp-cyan'],
  catalog: [
    { id: 'sofa-neon', name: 'Sofá', cost: 10 },
    { id: 'lamp-cyan', name: 'Lámpara', cost: 4 },
    { id: 'futuro', name: '?', cost: 1 },
  ],
};
describe('inventario', () => {
  it('hay un recuerdo por cada misión, sin repetir ni sobrar', () => {
    expect(KEEPSAKES.map((k) => k.mission)).toEqual(['datavault-1', ...STOPS.map((s) => s.mission), FINALE_MISSION]);
    expect(keepsakesFor((id) => id === 'config-1').map((k) => k.name)).toEqual(['Cable de más']);
  });
  it('dice qué se tiene, qué se usa y cuánto falta; ignora lo que no conoce', () => {
    expect(itemViews(home).map(({ id, owned, inUse, missing }) => ({ id, owned, inUse, missing }))).toEqual([
      { id: 'sofa-neon', owned: false, inUse: false, missing: 3 },
      { id: 'lamp-cyan', owned: true, inUse: true, missing: 0 },
    ]);
  });
  it('quitar un objeto vuelve al original y no toca lo demás', () => {
    expect(toggled(home, 'lamp-cyan')).toEqual({
      room: 'ABCD',
      furnitureId: 'sofa-basic',
      lightingId: 'lamp-warm',
      petStyle: 'bot-cyan',
    });
    expect(toggled(home, 'sofa-neon').furnitureId).toBe('sofa-neon');
  });
});
describe('mapa', () => {
  it('todo lugar tiene puntos con nombre dentro del dibujo', () => {
    for (const p of ['city', 'home', 'cafe', 'roof', 'balcony'] as const) {
      const all = pointsOf(p);
      expect(all.length, p).toBeGreaterThan(0);
      for (const q of all) {
        expect(q.left).toBeGreaterThan(0);
        expect(q.left).toBeLessThan(100);
        expect(q.top).toBeGreaterThan(0);
        expect(q.top).toBeLessThan(100);
      }
    }
  });
  it('usa la altura de cada lugar', () => {
    expect(toPercent('city', 450, 210)).toEqual({ left: 50, top: 50 });
    expect(toPercent('home', 450, 250)).toEqual({ left: 50, top: 50 });
  });
});
