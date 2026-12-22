// Áreas caminables por lugar, medidas sobre el arte real (900×500). Las coordenadas son de los PIES.
// Los bloqueos son la huella de los muebles en el piso, no el dibujo completo: la parte alta del
// personaje puede pasar por delante o detrás de un mueble sin que el cuerpo choque con él.
import apartmentMap from './apartment-map.json';
import streetMap from './boot-street-map.json';

export type Place = 'home' | 'cafe' | 'roof' | 'balcony';
export type Rect = { x: number; y: number; w: number; h: number };
export type WalkArea = { minX: number; maxX: number; minY: number; maxY: number; blockers: Rect[] };

/** Caja de colisión de los pies: 22×9 px. */
export const FEET = { halfW: 11, up: 5, down: 4 } as const;

type TiledObject = { x: number; y: number; width: number; height: number };
const objectsOf = (map: { layers: unknown }, name: string): TiledObject[] =>
  ((map.layers as { name: string; objects?: TiledObject[] }[]).find((l) => l.name === name)?.objects ?? []);
const toRects = (objs: TiledObject[]): Rect[] => objs.map((o) => ({ x: o.x, y: o.y, w: o.width, h: o.height }));

export const homeBlockers: Rect[] = toRects(objectsOf(apartmentMap, 'collision'));

/** Calle de Boot Sequence (900×420): el asfalto termina en y≈345; más abajo están los tejados. */
export const STREET_AREA: WalkArea = { minX: 30, maxX: 862, minY: 205, maxY: 345, blockers: toRects(objectsOf(streetMap, 'collision')) };
export const STREET_SPAWNS = { owner: [275, 320], guest: [350, 320] } as const;

export const WALK_AREAS: Record<Place, WalkArea> = {
  home: { minX: 22, maxX: 878, minY: 108, maxY: 470, blockers: homeBlockers },
  cafe: {
    minX: 85, maxX: 815, minY: 255, maxY: 462,
    blockers: [
      { x: 85, y: 340, w: 130, h: 100 }, // mesa izquierda con sillas
      { x: 665, y: 340, w: 150, h: 100 }, // mesa derecha con sillas
    ],
  },
  roof: {
    minX: 105, maxX: 800, minY: 150, maxY: 440,
    blockers: [
      { x: 130, y: 75, w: 195, h: 125 }, // aire acondicionado y caja
      { x: 595, y: 110, w: 200, h: 105 }, // sillas y mesita
    ],
  },
  balcony: { minX: 195, maxX: 765, minY: 305, maxY: 465, blockers: [] },
};

export function blockedAt(area: WalkArea, x: number, y: number): boolean {
  if (x < area.minX || x > area.maxX || y < area.minY || y > area.maxY) return true;
  return area.blockers.some(
    (r) => x + FEET.halfW > r.x && x - FEET.halfW < r.x + r.w && y + FEET.down > r.y && y - FEET.up < r.y + r.h,
  );
}

/** Avanza hacia el destino; si choca, desliza por el eje libre en lugar de frenar en seco. */
export function resolveMove(area: WalkArea, x: number, y: number, nextX: number, nextY: number): { x: number; y: number } {
  const cx = Math.min(Math.max(nextX, area.minX), area.maxX);
  const cy = Math.min(Math.max(nextY, area.minY), area.maxY);
  if (!blockedAt(area, cx, cy)) return { x: cx, y: cy };
  if (!blockedAt(area, cx, y)) return { x: cx, y };
  if (!blockedAt(area, x, cy)) return { x, y: cy };
  return { x, y };
}

export const SPAWNS: Record<Place, { owner: [number, number]; guest: [number, number] }> = {
  home: { owner: [392, 392], guest: [452, 392] },
  cafe: { owner: [340, 392], guest: [560, 392] },
  roof: { owner: [365, 392], guest: [535, 392] },
  balcony: { owner: [380, 378], guest: [500, 378] },
};
