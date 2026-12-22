import { describe, expect, it } from 'vitest';
import apartmentMap from './apartment-map.json';
import { SPAWNS, WALK_AREAS, blockedAt, resolveMove, type Place } from './walkAreas';

type Zone = { name: string; x: number; y: number; width: number; height: number };
const zones = ((apartmentMap.layers as { name: string; objects?: Zone[] }[]).find((l) => l.name === 'interactions')?.objects ?? []);

describe('áreas caminables', () => {
  it('todos los puntos de aparición son transitables', () => {
    for (const place of Object.keys(SPAWNS) as Place[])
      for (const [x, y] of Object.values(SPAWNS[place])) expect(blockedAt(WALK_AREAS[place], x, y), `${place} ${x},${y}`).toBe(false);
  });
  it('cada zona de interacción del hogar tiene suelo donde pararse', () => {
    expect(zones.map((z) => z.name).sort()).toEqual(['bedroom', 'computer-ada', 'computer-grace', 'resting-couch']);
    for (const z of zones) expect(blockedAt(WALK_AREAS.home, z.x + z.width / 2, z.y + z.height / 2), z.name).toBe(false);
  });
  it('se puede llegar a las computadoras y al piso bajo la ventana', () => {
    const home = WALK_AREAS.home;
    expect(blockedAt(home, 392, 190)).toBe(false);
    expect(blockedAt(home, 520, 190)).toBe(false);
    expect(blockedAt(home, 160, 130)).toBe(false);
  });
  it('los muebles bloquean y las paredes también', () => {
    const home = WALK_AREAS.home;
    expect(blockedAt(home, 450, 100)).toBe(true); // escritorio
    expect(blockedAt(home, 220, 300)).toBe(true); // mesa de centro
    expect(blockedAt(home, 780, 320)).toBe(true); // cama
    expect(blockedAt(home, 5, 300)).toBe(true); // pared
  });
  it('desliza por un eje en vez de frenar en seco', () => {
    const home = WALK_AREAS.home;
    // Junto a la mesa de centro, avanzar en diagonal hacia ella conserva el movimiento libre.
    const r = resolveMove(home, 150, 300, 160, 310);
    expect(r.x).toBeGreaterThan(150);
    const wall = resolveMove(home, 150, 112, 140, 90); // pared superior: se frena en Y, sigue en X
    expect(wall).toEqual({ x: 140, y: 108 });
  });
  it('las salas secundarias no heredan los muebles del hogar', () => {
    expect(WALK_AREAS.cafe.blockers).not.toBe(WALK_AREAS.home.blockers);
    expect(blockedAt(WALK_AREAS.cafe, 450, 300)).toBe(false);
    expect(blockedAt(WALK_AREAS.balcony, 450, 380)).toBe(false);
  });
});
