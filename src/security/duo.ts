// «Ronda de puertas»: reto para dos, o a solas con Bit. Reglas puras, sin React ni Phaser.
// Una persona ve la pista y la otra las etiquetas. Ninguna de las dos puede sola con lo que ve.
import { mulberry32 } from '../datavault/datasets';
import { SESSIONS, type Session } from './session';

export type Slot = 'owner' | 'guest';
export const FINAL = 3;
export const DONE = 4;
export type Clue = { sql: string; words: string; door: number };
export type Round = { doors: Session[]; clues: Clue[] };

const PLACES = ['casa', 'calle', 'cafe'];
const HOURS = ['02:16', '06:45', '09:30', '13:20', '18:05', '22:40'];
type Rule = {
  sql: string;
  words: string;
  pick: (doors: Session[]) => Session[];
  /** Condiciones sueltas: cada una debe engañar al menos una vez. */ bait: ((s: Session) => boolean)[];
};

const rulesFor = (round: number, place: string): Rule[] => {
  const here = (s: Session) => s.place === place;
  if (round === 0)
    return [
      {
        sql: 'WHERE days_open > 30',
        words: 'Lleva más de 30 días abierta.',
        pick: (d) => d.filter((s) => s.days_open > 30),
        bait: [],
      },
    ];
  if (round === 1)
    return [
      {
        sql: `WHERE place = '${place}'\n  AND days_open < 5`,
        words: `Está en ${place} y, además, lleva menos de 5 días.`,
        pick: (d) => d.filter((s) => here(s) && s.days_open < 5),
        bait: [here, (s) => s.days_open < 5],
      },
    ];
  if (round === 2)
    return [
      {
        sql: `WHERE place = '${place}'\nORDER BY days_open DESC\nLIMIT 1`,
        words: `De las que están en ${place}, la que lleva más días.`,
        pick: (d) =>
          d
            .filter(here)
            .sort((a, b) => b.days_open - a.days_open)
            .slice(0, 1),
        bait: [here],
      },
    ];
  return [
    {
      sql: `WHERE place = '${place}'\n  AND last_used < '12:00'`,
      words: `Está en ${place} y se usó antes de las 12:00.`,
      pick: (d) => d.filter((s) => here(s) && s.last_used < '12:00'),
      bait: [here, (s) => s.last_used < '12:00'],
    },
    {
      sql: `WHERE place <> '${place}'\n  AND days_open > 20`,
      words: `No está en ${place} y lleva más de 20 días.`,
      pick: (d) => d.filter((s) => !here(s) && s.days_open > 20),
      bait: [(s) => !here(s), (s) => s.days_open > 20],
    },
  ];
};

/** La misma semilla da la misma ronda en los dos equipos. Siempre hay una sola puerta por pista. */
export function makeRound(seed: number, round: number): Round {
  const rnd = mulberry32(seed * 10 + round);
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  for (;;) {
    const rules = rulesFor(round, pick(PLACES)),
      used = new Set<number>();
    const doors = SESSIONS.map((s) => {
      let days = 0;
      do days = Math.floor(rnd() * 46);
      while (used.has(days));
      used.add(days);
      return { id: s.id, device: s.device, place: pick(PLACES), last_used: pick(HOURS), days_open: days };
    });
    const hits = rules.map((r) => r.pick(doors));
    if (
      hits.every((h, i) => h.length === 1 && rules[i].bait.every((b) => doors.filter(b).length > 1)) &&
      (round !== 2 || Math.max(...doors.map((d) => d.days_open)) > hits[0][0].days_open)
    ) {
      return { doors, clues: rules.map((r, i) => ({ sql: r.sql, words: r.words, door: hits[i][0].id })) };
    }
  }
}

/** Quién lee la pista. En la última cada quien lee la de la otra persona. */
export const readsClue = (round: number, slot: Slot) => round === FINAL || (round % 2 === 0) === (slot === 'owner');
/** Puertas que le toca cerrar a esta persona. A solas, todas. */
export function myDoors(r: Round, round: number, slot: Slot, solo: boolean): number[] {
  if (solo) return r.clues.map((c) => c.door);
  if (round === FINAL) return [r.clues[slot === 'owner' ? 0 : 1].door];
  return readsClue(round, slot) ? [] : [r.clues[0].door];
}
export function myClues(r: Round, round: number, slot: Slot, solo: boolean): Clue[] {
  if (solo) return r.clues;
  if (round === FINAL) return [r.clues[slot === 'owner' ? 1 : 0]];
  return readsClue(round, slot) ? r.clues : [];
}

/** Lo que cada equipo repite cada dos segundos. Si un mensaje se pierde, el siguiente lo corrige. */
export type Beat = { seed: number; round: number; door: number; held: boolean };
export const encode = (b: Beat) => `${b.seed}.${b.round}.${b.door}.${b.held ? 1 : 0}`;
export function decode(data?: string): Beat | null {
  const m = /^(\d{1,6})\.([0-4])\.([0-5])\.([01])$/.exec(data ?? '');
  return m && { seed: +m[1], round: +m[2], door: +m[3], held: m[4] === '1' };
}
export type Game = { seed: number; round: number };
/** Gana siempre el más avanzado: los dos equipos terminan igual sin importar el orden de llegada. */
export const merge = (mine: Game, other: Game): Game =>
  other.seed > mine.seed || (other.seed === mine.seed && other.round > mine.round)
    ? { seed: other.seed, round: other.round }
    : mine;

export const OOPS = [
  'Esa no era. Salió un gato que tampoco es tuyo.',
  'Esa no era. Alguien pidió que apagaran la luz.',
  'Esa no era. Era el repartidor, y ya se comió tu pizza.',
  'Esa no era. Bit la volvió a abrir y finge que no vio nada.',
];
