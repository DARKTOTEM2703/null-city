import { ZONE_LABELS } from '../game/walkAreas';
import type { Place } from './HomeScene';

type Talk = { who: string; says: string; english: string };
/** Todo lo que se lee en cada lugar. Un lugar nuevo se agrega aquí, no con condiciones en la pantalla. */
export const PLACE_TEXT: Record<
  Place,
  { nav: string; title: string; labels: [string, string, string, string]; talk?: Talk }
> = {
  home: {
    nav: 'Hogar',
    title: 'Un lugar para volver',
    labels: ['SALA', 'HABITACIÓN', 'COCINA', 'ESPACIO DE PROGRAMACIÓN · 2 COMPUTADORAS'],
  },
  cafe: {
    nav: 'Café Lúmen',
    title: 'Café Lúmen',
    labels: [
      'CAFÉ LÚMEN',
      'TÍA PIXEL · BARISTA',
      'TÉ Y CHOCOLATE CALIENTE',
      'UN PASEO OPCIONAL · SIN EFECTO EN EL PROGRESO',
    ],
    talk: {
      who: 'TÍA PIXEL · CAFÉ LÚMEN',
      says: '“El apagón llegó sin tormenta. Desde entonces preparo el té a la luz de emergencia. ¿Les guardo una mesa?”',
      english: '“The lights went out before the rain.” · Las luces se fueron antes de la lluvia.',
    },
  },
  roof: {
    nav: 'Azotea',
    title: 'La azotea bajo la lluvia',
    labels: ['AZOTEA', 'NOVA · CANAL ABIERTO', 'VISTA DE NULL//CITY', 'UN PASEO OPCIONAL · SIN EFECTO EN EL PROGRESO'],
    talk: {
      who: 'NOVA · TRANSMISIÓN DE MANTENIMIENTO',
      says: '“La señal no se cayó: alguien la apagó desde dentro. Cuando estén listos, revisamos el registro. Hoy también pueden descansar.”',
      english: '“The city is still listening.” · La ciudad todavía escucha.',
    },
  },
  balcony: {
    nav: 'Balcón',
    title: 'El balcón compartido',
    labels: ['BALCÓN', 'PLANTAS · TÉ · LLUVIA', 'DOS SILLAS · UNA MESA', 'ACTIVIDAD OPCIONAL · SIN EFECTO ACADÉMICO'],
    talk: {
      who: 'UN DESCANSO EN CASA',
      says: '“No hace falta resolver nada ahora. La ciudad puede esperar unos minutos.”',
      english: '“Let’s take a quiet moment.” · Tomémonos un momento tranquilo.',
    },
  },
};
export const PLACES = Object.keys(PLACE_TEXT) as Place[];
/** «go-cafe» → «cafe»; cualquier otra acción no es un viaje. */
export const placeOf = (action: string) => PLACES.find((p) => action === `go-${p}`);
export const zoneLabel = (zone: string, verb?: (id: number) => string) =>
  zone.startsWith('crate-')
    ? 'Abrir la caja'
    : zone.startsWith('session-')
      ? (verb?.(Number(zone.slice(8))) ?? 'Mirar esta puerta')
      : (ZONE_LABELS[zone] ?? 'Interactuar');
