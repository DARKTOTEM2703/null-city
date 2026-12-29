// Áreas caminables por lugar, medidas sobre el arte real (900×500). Las coordenadas son de los PIES.
// Los bloqueos son la huella de los muebles en el piso, no el dibujo completo: la parte alta del
// personaje puede pasar por delante o detrás de un mueble sin que el cuerpo choque con él.
import apartmentMap from './apartment-map.json';
import streetMap from './boot-street-map.json';
import { CONSOLE_AT, CRATES } from '../datavault/quest';

export type Place = 'home' | 'cafe' | 'roof' | 'balcony';
export type Rect = { x: number; y: number; w: number; h: number };
export type WalkArea = { minX: number; maxX: number; minY: number; maxY: number; blockers: Rect[] };

/** Caja de colisión de los pies: 22×9 px. */
export const FEET = { halfW: 11, up: 5, down: 4 } as const;

type TiledObject = { x: number; y: number; width: number; height: number };
const objectsOf = (map: { layers: unknown }, name: string): TiledObject[] =>
  (map.layers as { name: string; objects?: TiledObject[] }[]).find((l) => l.name === name)?.objects ?? [];
const toRects = (objs: TiledObject[]): Rect[] => objs.map((o) => ({ x: o.x, y: o.y, w: o.width, h: o.height }));

export const homeBlockers: Rect[] = toRects(objectsOf(apartmentMap, 'collision'));

/** Calle de Boot Sequence (900×420): el asfalto termina en y≈345; más abajo están los tejados. */
export const STREET_AREA: WalkArea = {
  minX: 30,
  maxX: 862,
  minY: 205,
  maxY: 345,
  blockers: toRects(objectsOf(streetMap, 'collision')),
};
export const STREET_SPAWNS = { owner: [275, 320], guest: [350, 320] } as const;

export const WALK_AREAS: Record<Place, WalkArea> = {
  home: { minX: 22, maxX: 878, minY: 108, maxY: 470, blockers: homeBlockers },
  cafe: {
    minX: 85,
    maxX: 815,
    minY: 255,
    maxY: 462,
    blockers: [
      { x: 85, y: 328, w: 130, h: 112 }, // mesa izquierda con sillas y flores
      { x: 665, y: 328, w: 150, h: 112 }, // mesa derecha con sillas y flores
    ],
  },
  roof: {
    minX: 105,
    maxX: 800,
    minY: 150,
    maxY: 440,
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
export function resolveMove(
  area: WalkArea,
  x: number,
  y: number,
  nextX: number,
  nextY: number,
): { x: number; y: number } {
  const cx = Math.min(Math.max(nextX, area.minX), area.maxX);
  const cy = Math.min(Math.max(nextY, area.minY), area.maxY);
  // Si algo apareció encima (una caja del reto), se puede salir caminando.
  if (!blockedAt(area, cx, cy) || blockedAt(area, x, y)) return { x: cx, y: cy };
  if (!blockedAt(area, cx, y)) return { x: cx, y };
  if (!blockedAt(area, x, cy)) return { x, y: cy };
  return { x, y };
}

export const SPAWNS: Record<Place, { owner: [number, number]; guest: [number, number] }> = {
  home: { owner: [392, 392], guest: [452, 392] },
  cafe: { owner: [270, 420], guest: [632, 420] },
  roof: { owner: [365, 392], guest: [535, 392] },
  balcony: { owner: [380, 378], guest: [500, 378] },
};

/** Dónde se sientan: tapete de casa, tapete junto a la mesa del café, piso de la azotea y balcón. */
export const SEATS: Record<Place, [[number, number], [number, number]]> = {
  home: [
    [186, 402],
    [268, 402],
  ],
  cafe: [
    [104, 456],
    [178, 456],
  ],
  roof: [
    [650, 238],
    [730, 238],
  ],
  balcony: [
    [262, 345],
    [346, 345],
  ],
};

export type Zone = Rect & { name: string };
const toZones = (objs: (TiledObject & { name?: string })[]): Zone[] =>
  objs.map((o) => ({ name: o.name ?? '', x: o.x, y: o.y, w: o.width, h: o.height }));
const exit = (x: number, y: number, w: number, h: number): Zone => ({ name: 'exit', x, y, w, h });

/** Zonas de interacción por lugar. Hogar y calle vienen de sus mapas; el resto se define aquí. */
export const ZONES: Record<Place | 'city', Zone[]> = {
  home: toZones(objectsOf(apartmentMap, 'interactions')),
  city: toZones(objectsOf(streetMap, 'interactions')),
  cafe: [{ name: 'tia', x: 530, y: 255, w: 118, h: 45 }, exit(365, 422, 130, 40)],
  roof: [{ name: 'radio', x: 232, y: 200, w: 104, h: 46 }, exit(105, 200, 70, 90)],
  balcony: [exit(400, 425, 130, 40)],
};
/** Dónde flota la flecha de objetivo (sobre el dibujo, no sobre la zona). */
export const MARKERS: Record<string, [number, number]> = {
  'home:pet': [560, 312],
  'home:door': [450, 405],
  'home:computer-ada': [392, 50],
  'cafe:tia': [606, 88],
  'cafe:exit': [430, 400],
  'roof:exit': [66, 80],
  'balcony:exit': [465, 405],
  'city:nova': [445, 188],
  'city:cafe-door': [185, 105],
  'city:home-door': [277, 75],
  'city:terminal': [44, 146],
  'roof:radio': [287, 112],
};

export const ZONE_LABELS: Record<string, string> = {
  pet: 'Hablar con Bit',
  door: 'Salir a la calle',
  exit: 'Salir a la calle',
  'computer-ada': 'Usar computadora',
  'computer-grace': 'Usar computadora',
  'resting-couch': 'Descansar',
  bedroom: 'Descansar',
  tia: 'Hablar con Tía Pixel',
  nova: 'Hablar con Nova',
  terminal: 'Revisar registro',
  relay: 'Usar el relé',
  console: 'Preguntarle a la pantalla',
  'cafe-door': 'Entrar al Café Lúmen',
  'home-door': 'Entrar a casa',
  radio: 'Usar la radio',
  eco: 'Hablar con Eco',
};

/** Reto SQL: Tía Pixel saca las cajas del almacén al piso del café. */
export const questZones = (): Zone[] => [
  ...CRATES.map((c) => ({ name: `crate-${c.id}`, x: c.x - 34, y: c.y - 16, w: 68, h: 40 })),
  { name: 'console', x: CONSOLE_AT.x - 48, y: 255, w: 96, h: 50 },
];
export const questArea = (area: WalkArea): WalkArea => ({
  ...area,
  blockers: [...area.blockers, ...CRATES.map((c) => ({ x: c.x - 18, y: c.y - 8, w: 36, h: 10 }))],
});

/** Dónde se queda Eco después del final. */
export const ECO_AT = { x: 640, y: 272 } as const;
export const ecoZone: Zone = { name: 'eco', x: ECO_AT.x - 44, y: ECO_AT.y - 6, w: 88, h: 48 };
