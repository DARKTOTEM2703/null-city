// Dónde ocurre una parada y con qué objetos. Datos puros: lo dibujan Apartment (interiores) y City (calle).
import type { Rect, WalkArea, Zone } from '../game/walkAreas';
import { DOORS } from './session';

export type Spot = { id: number; x: number; y: number };
export type Stage = {
  place: 'home' | 'roof' | 'city';
  prop: 'door' | 'drone' | 'trace';
  spots: Spot[];
  /** Cómo se llama cada objeto en los mensajes. Siempre en femenino. */
  noun: 'puerta' | 'carta' | 'pisada';
  /** Dónde se escriben las preguntas: el nombre de su zona y cómo se le dice. */
  desk: { zone: 'computer-ada' | 'radio' | 'terminal'; label: string; back: string; hint: string };
};
export const HOME_STAGE: Stage = {
  place: 'home',
  prop: 'door',
  noun: 'puerta',
  spots: DOORS,
  desk: {
    zone: 'computer-ada',
    label: 'Tu computadora',
    back: 'Vuelve a tu computadora',
    hint: 'Está en el escritorio, arriba. Acércate y pulsa E.',
  },
};
/** Drones mensajeros detenidos sobre la azotea. */
export const ROOF_STAGE: Stage = {
  place: 'roof',
  prop: 'drone',
  noun: 'carta',
  spots: [
    [240, 345],
    [350, 300],
    [455, 350],
    [560, 300],
    [670, 345],
  ].map(([x, y], i) => ({ id: i + 1, x, y })),
  desk: {
    zone: 'radio',
    label: 'La radio de la azotea',
    back: 'Vuelve a la radio',
    hint: 'Está arriba, junto al aire acondicionado. Acércate y pulsa E.',
  },
};
/** Pisadas revueltas por la calle: el orden lo da la hora, no el lugar. */
export const STREET_STAGE: Stage = {
  place: 'city',
  prop: 'trace',
  noun: 'pisada',
  spots: [
    [620, 310],
    [700, 250],
    [215, 315],
    [560, 245],
    [340, 280],
  ].map(([x, y], i) => ({ id: i + 1, x, y })),
  desk: {
    zone: 'terminal',
    label: 'La terminal de la calle',
    back: 'Vuelve a la terminal',
    hint: 'Está a la izquierda de la calle. Acércate y pulsa E.',
  },
};

/** Vaivén de los drones, en píxeles. La zona es más ancha que el vaivén: quedarse quieto debajo siempre alcanza. */
export const DRIFT = 20;
export const driftAt = (stage: Stage, id: number, ms: number) =>
  stage.prop === 'drone' ? Math.sin(ms / 1400 + id * 1.9) * DRIFT : 0;
export const stageZones = (stage: Stage, ms = 0): Zone[] =>
  stage.spots.map((s) => ({
    name: `session-${s.id}`,
    x: s.x - 34 + driftAt(stage, s.id, ms),
    y: s.y - 16,
    w: 68,
    h: 46,
  }));
/** Solo las puertas estorban: los drones vuelan y las pisadas están en el piso. */
export const stageArea = (area: WalkArea, stage: Stage): WalkArea => {
  const feet: Rect[] = stage.prop === 'door' ? stage.spots.map((d) => ({ x: d.x - 17, y: d.y - 7, w: 34, h: 8 })) : [];
  return { ...area, blockers: [...area.blockers, ...feet] };
};
