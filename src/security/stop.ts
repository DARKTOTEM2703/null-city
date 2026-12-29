// Lo común de las paradas de ciberseguridad que se juegan en casa: cinco puertas y la computadora.
// Tipos y reglas puras. Cada parada aporta su tabla, sus pasos y cómo se ven las puertas (DoorStop).
import type { Lesson } from '../datavault/quest';
import type { Row } from '../labs/sqlChallenges';
import type { Line } from '../story/chapter1';
import type { Stage } from './stage';

export type DoorRow = { id: number; [column: string]: string | number };
export type Lit = { order: number; label: string };
export const quoted = (v: string) => `'${v.replace(/'/g, "''")}'`;

/** Cada fila devuelta enciende su puerta. */
export function litRows(all: DoorRow[], rows: Row[]): Map<number, Lit> {
  const lit = new Map<number, Lit>();
  rows.forEach((row, i) => {
    const entries = Object.entries(row);
    const hit = all.find(
      (s) => !lit.has(s.id) && entries.length > 0 && entries.every(([k, v]) => k in s && String(s[k]) === String(v)),
    );
    if (hit) lit.set(hit.id, { order: i + 1, label: entries.map(([, v]) => String(v)).join(' · ') });
  });
  return lit;
}

/** null si la respuesta sirve; si no, lo que diría Bit al ver las puertas. */
export function checkRows(
  all: DoorRow[],
  got: Row[],
  want: Row[],
  strict: boolean,
  noun: Stage['noun'] = 'puerta',
): string | null {
  const g = [...litRows(all, got).keys()],
    w = [...litRows(all, want).keys()];
  if (!got.length) return `No se encendió ninguna. Ninguna ${noun} cumple eso.`;
  if (!g.length) return `Contestó algo, pero no son ${noun}s de aquí. Pide las etiquetas tal cual.`;
  const missing = w.filter((id) => !g.includes(id)).length,
    extra = g.filter((id) => !w.includes(id)).length;
  if (extra && !missing)
    return extra === 1 ? `Casi. Se encendió una ${noun} de más.` : `Se encendieron ${extra} ${noun}s de más.`;
  if (missing && !extra) return missing === 1 ? `Casi. Falta una ${noun}.` : `Faltan ${missing} ${noun}s.`;
  if (missing) return 'Esas no son. Revisa la condición después de WHERE.';
  const gc = Object.keys(got[0]),
    wc = Object.keys(want[0]);
  const lacking = wc.find((c) => !gc.includes(c));
  if (lacking) return `Es esa ${noun}, pero me falta ver «${lacking}».`;
  if (!strict) return null;
  if (gc.length > wc.length) return 'Vas bien, pero me enseñas etiquetas que no pedí.';
  if (gc.join() !== wc.join()) return `Son las etiquetas correctas, pero las pedí así: ${wc.join(', ')}.`;
  if (g.join() !== w.join()) return 'Son esas, pero no en ese orden. Mira los números.';
  return null;
}

type Base = { id: string; topic: string; say: string; win: string; /** Lo que queda en la bitácora. */ note: string[] };
export type SqlStep = Base & {
  kind: 'sql';
  own: boolean;
  task: string;
  lesson?: Lesson;
  /** El texto se escribe dentro de una pregunta ya hecha, como en un formulario. */ form?: {
    before: string;
    after: string;
  };
  hints: string[];
  reference: string;
};
export type Option = {
  text: string;
  reply: string;
  ok?: true;
  /** Consecuencia que se ve en las puertas; la interpreta scene(). */ effect?: string;
};
export type ChoiceStep = Base & { kind: 'choice'; message?: string; options: Option[] };
/** Pruebas en el piso, en orden. «win» es lo que se lee al superar la última. */
export type DoorTry = {
  objective: string;
  hint: string;
  target: number;
  ids: number[];
  wrong: string | ((id: number) => string);
  line: string;
  /** Sin flecha hasta el primer error: hay que saber a dónde ir. */ quiet?: true;
};
export type DoorStep = Base & {
  kind: 'door';
  tries: DoorTry[];
  /** Si vuelve a la computadora. */ away: string;
  /** Botón que lleva al piso. */ go: string;
  verb: string;
};
/** Texto con las letras corridas: se gira hasta que se lee. */
export type DialStep = Base & { kind: 'dial'; plain: string; shift: number; wrong: string };
export type Step = SqlStep | ChoiceStep | DoorStep | DialStep;
/** Corre cada letra n lugares. Espacios y signos se quedan igual. */
export const rotate = (text: string, n: number) =>
  text.replace(/[a-z]/g, (c) => String.fromCharCode(97 + ((((c.charCodeAt(0) - 97 + n) % 26) + 26) % 26)));

/** Lo que una persona resuelve en pareja y le sirve a la otra. Viaja por «vault-query», que solo retransmite texto. */
export type Shared = { s: string; k: string; a: string; t?: number };
export const encodeShared = (m: Shared) => JSON.stringify(m);
export function decodeShared(data?: string): Shared | null {
  if (!data?.startsWith('{')) return null;
  try {
    const m = JSON.parse(data) as Shared;
    return typeof m.s === 'string' &&
      typeof m.k === 'string' &&
      typeof m.a === 'string' &&
      (m.t === undefined || Number.isInteger(m.t))
      ? m
      : null;
  } catch {
    return null;
  }
}

export type StopSave = { looked: number[]; step: number };
export type SceneState = {
  step: Step;
  index: number;
  looked: number[];
  solved: boolean;
  writing: boolean;
  effect: string;
  /** Prueba actual dentro de un paso del piso. */ tryAt?: number;
};
export type DoorStop = {
  id: string;
  mission: string;
  /** Sin esto ocurre en casa, con puertas y la computadora. */
  stage?: Stage;
  table: string;
  rows: DoorRow[];
  name: (id: number) => string;
  /** Columna que ya se lee en el título de la tarjeta. */
  title: string;
  columns: readonly { code: string; means: string }[];
  legend: string;
  steps: (slot: 'owner' | 'guest') => Step[];
  note: (step: Step, answer: string) => ReturnType<ReturnType<typeof noteOf>>;
  load: (playerId: string) => StopSave | null;
  save: (playerId: string, save: StopSave | null) => void;
  intro: Line[];
  outro: Line[];
  /** SQL que crea la tabla para cada paso, y la de otras personas para comprobar la respuesta. */
  setup: (index: number) => string;
  make: (seed: number) => string;
  look: {
    need: number;
    objective: string;
    hint: string;
    early: string;
    first: string;
    verb: string;
    line: (id: number, shut: boolean) => string;
  };
  /** Cuando la respuesta solo funciona con estos datos. */
  copied: string;
  /** Con la puerta cerrada, la tarjeta no enseña sus datos. */
  secret?: true;
  scene: (state: SceneState) => { closed: number[]; red: number[] };
};

/** Apunte con el formato de /api/notebook. Siempre privado. */
export const noteOf = (prefix: string) => (step: Step, answer: string) => {
  const sql = step.kind === 'sql';
  return {
    category: 'glossary',
    title: `Seguridad · ${step.topic}`,
    tags: ['seguridad', 'automático', `${prefix}-${step.id.slice(2)}`],
    concept: step.topic,
    district: null,
    level: null,
    language: sql ? 'sql' : 'text',
    body: [...step.note.map((n) => (sql ? `-- ${n}` : n)), ...(sql ? ['', `-- ${step.task}`, answer] : [])].join('\n'),
    reviewOn: '',
    visibility: 'private' as const,
    room: '',
  };
};

/** Avance local de una parada; descarta lo que no reconoce. */
export function progressStore(name: string, ids: number[], last: number) {
  const key = (playerId: string) => `nullcity:security:${name}:${playerId}`;
  return {
    load(playerId: string): StopSave | null {
      try {
        const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as StopSave | null;
        if (v && Array.isArray(v.looked) && Number.isInteger(v.step) && v.step >= 0 && v.step <= last)
          return { looked: v.looked.filter((n) => ids.includes(n)), step: v.step };
      } catch {
        /* se empieza de cero */
      }
      return null;
    },
    save(playerId: string, save: StopSave | null) {
      try {
        if (save) localStorage.setItem(key(playerId), JSON.stringify(save));
        else localStorage.removeItem(key(playerId));
      } catch {
        /* sin almacenamiento sigue en memoria */
      }
    },
  };
}
