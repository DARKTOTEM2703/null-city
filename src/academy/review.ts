// Repaso: volver a recordar algo cuando empieza a olvidarse. Vive en este navegador; no es una nota y nunca apaga una luz.
import { DISTRICTS, PER, type Played } from './progress';

export type Mark = {
  /** Cuántas veces seguidas salió bien: más veces, más espera. */ box: number;
  due: number;
  /** Tropiezos de la última vez. */ miss: number;
};
export type Marks = Record<string, Mark>;
export type Ref = { d: number; i: number };
const DAY = 86_400_000,
  WAIT = [1, 3, 7, 16, 35, 60],
  key = (p: string) => `nullcity:review:${p}`;
/** Una sesión corta: se puede dejar en cualquier momento. */
export const SESSION = 5;
export const refId = (r: Ref) => `${r.d}-${r.i}`;

export function loadMarks(playerId: string): Marks {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as Marks | null,
      out: Marks = {};
    if (v && typeof v === 'object')
      for (const [id, m] of Object.entries(v))
        if (/^\d{1,2}-[1-6]$/.test(id) && m && [m.box, m.due, m.miss].every(Number.isFinite))
          out[id] = {
            box: Math.min(WAIT.length - 1, Math.max(0, Math.trunc(m.box))),
            due: m.due,
            miss: Math.max(0, m.miss),
          };
    return out;
  } catch {
    return {};
  }
}
export function saveMarks(playerId: string, m: Marks) {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(m));
  } catch {
    /* sigue en memoria */
  }
}

/** Tras terminar un nivel: sin tropiezos se espera más; con uno o dos, lo mismo; con más, vuelve mañana. */
export function mark(all: Marks, r: Ref, miss: number, now: number): Marks {
  const old = all[refId(r)],
    box = !old ? 0 : miss === 0 ? Math.min(old.box + 1, WAIT.length - 1) : miss < 3 ? old.box : 0;
  return { ...all, [refId(r)]: { box, miss, due: now + WAIT[box] * DAY } };
}
/** Lo que toca hoy: primero lo que más costó, luego lo que lleva más tiempo. Lo encendido en otro equipo no tiene marca y también toca. */
export function dueNow(played: Played, all: Marks, now: number): Ref[] {
  const out: (Ref & Mark)[] = [];
  for (let d = 1; d <= DISTRICTS; d++)
    for (const i of played[d] ?? [])
      if (i <= PER) {
        const m = all[refId({ d, i })] ?? { box: 0, due: 0, miss: 0 };
        if (m.due <= now) out.push({ d, i, ...m });
      }
  return out
    .sort((a, b) => Math.min(b.miss, 3) - Math.min(a.miss, 3) || a.due - b.due || a.d - b.d || a.i - b.i)
    .map(({ d, i }) => ({ d, i }));
}
/** Cada vuelta usa otro de los retos del nivel. */
export const taskFor = (all: Marks, r: Ref, tasks: number) => ((all[refId(r)]?.box ?? 0) + 1) % tasks;
