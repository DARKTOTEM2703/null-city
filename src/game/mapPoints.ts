// El mapa usa el dibujo real de cada lugar. Los puntos salen de las mismas zonas con las que se juega.
import type { Where } from '../story/chapter1';
import { ZONES } from './walkAreas';

export const PLACE_NAMES: Record<Where, string> = {
  city: 'Calle',
  home: 'Tu casa',
  cafe: 'Café Lúmen',
  roof: 'Azotea',
  balcony: 'Balcón',
};
export const PLACE_SIZE = (p: Where) => ({ w: 900, h: p === 'city' ? 420 : 500 });
const NAMES: Record<string, string> = {
  terminal: 'Registro',
  relay: 'Relé',
  nova: 'Nova',
  'cafe-door': 'Café Lúmen',
  'home-door': 'Tu casa',
  'computer-ada': 'Computadoras',
  'resting-couch': 'Sofá',
  bedroom: 'Cama',
  pet: 'Bit',
  door: 'Salida',
  exit: 'Salida',
  tia: 'Tía Pixel',
  radio: 'Radio',
};
/** Las dos puertas de la calle están pegadas: el nombre del café sube a su toldo para no encimarse. */
const LIFT: Record<string, number> = { 'cafe-door': 130 };
export type MapPoint = { id: string; name: string; left: number; top: number };
/** Posición en porcentaje del dibujo, sin salirse de él. */
export const toPercent = (p: Where, x: number, y: number) => {
  const { w, h } = PLACE_SIZE(p),
    clamp = (n: number) => Math.min(100, Math.max(0, n));
  return { left: clamp((x / w) * 100), top: clamp((y / h) * 100) };
};
export const pointsOf = (p: Where): MapPoint[] =>
  ZONES[p]
    .filter((z) => NAMES[z.name])
    .map((z) => ({ id: z.name, name: NAMES[z.name], ...toPercent(p, z.x + z.w / 2, LIFT[z.name] ?? z.y + z.h / 2) }));
