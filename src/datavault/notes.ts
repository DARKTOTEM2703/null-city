// Bitácora automática del reto SQL. Lo aprendido se anota solo: una copia local para consultarla
// junto a la pantalla y un apunte privado en la cuenta. No es evaluación ni concede progreso.
import { demoSql, type Ask } from './quest';

/** Las etiquetas de las cajas: lo que más se consulta mientras se escribe. */
export const LABELS = [
  { code: 'name', means: 'cómo se llama' },
  { code: 'category', means: 'de qué tipo es' },
  { code: 'stock', means: 'cuántas quedan' },
  { code: 'price_cents', means: 'cuánto cuesta, en centavos' },
] as const;

export type Learned = Record<string, { sql: string; synced: boolean }>;
const key = (playerId: string) => `nullcity:datavault:notes:${playerId}`;
export function loadLearned(playerId: string): Learned {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(
      Object.entries(v as Learned)
        .filter(([, n]) => typeof n?.sql === 'string')
        .map(([id, n]) => [id, { sql: n.sql, synced: n.synced === true }]),
    );
  } catch {
    return {};
  }
}
const store = (playerId: string, learned: Learned) => {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(learned));
  } catch {
    /* sin almacenamiento sigue en memoria */
  }
};
/** Guarda la primera respuesta que funcionó; repetir el reto no pisa ni duplica el apunte. */
export function learn(playerId: string, askId: string, sql: string): Learned {
  const all = loadLearned(playerId);
  if (all[askId]) return all;
  const next = { ...all, [askId]: { sql, synced: false } };
  store(playerId, next);
  return next;
}

export const noteTag = (askId: string) => `cafe-${askId}`;
/** Apunte con el formato de /api/notebook. Siempre privado. */
export function noteFor(ask: Ask, sql: string) {
  const lines = ask.lesson
    ? [
        '-- Qué hace cada parte',
        ...ask.lesson.demo.parts.map((p) => `${p.code}  -- ${p.means}`),
        '',
        '-- Ejemplo de Tía Pixel',
        demoSql(ask.lesson),
        '',
      ]
    : [];
  return {
    category: ask.lesson ? 'glossary' : 'code',
    title: `SQL · ${ask.topic}`,
    tags: ['sql', 'automático', noteTag(ask.id)],
    concept: ask.unlocks.filter((w) => w !== ',').join(', ') || ask.topic,
    district: null,
    level: null,
    language: 'sql',
    body: [...lines, `-- ${ask.task}`, sql].join('\n'),
    reviewOn: '',
    visibility: 'private' as const,
    room: '',
  };
}

type Listed = { ownerId: string; tags: string[] };
/** Sube los apuntes pendientes. Devuelve false si alguno se quedó solo en este navegador; se reintenta con el siguiente. */
export async function syncNotes<T extends { id: string }>(
  playerId: string,
  url: string,
  token: string,
  asks: T[],
  make: (ask: T, answer: string) => { tags: string[] },
  send: typeof fetch = fetch,
): Promise<boolean> {
  const pending = asks.filter((a) => loadLearned(playerId)[a.id]?.synced === false);
  if (!pending.length) return true;
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  try {
    const list = await send(url, { headers });
    if (!list.ok) return false;
    const mine = ((await list.json()) as Listed[]).filter((n) => n.ownerId === playerId).flatMap((n) => n.tags);
    for (const ask of pending) {
      const { sql } = loadLearned(playerId)[ask.id];
      const note = make(ask, sql);
      if (!mine.includes(note.tags.at(-1)!)) {
        // la última etiqueta identifica el apunte
        const res = await send(url, { method: 'POST', headers, body: JSON.stringify(note) });
        if (!res.ok) return false;
      }
      store(playerId, { ...loadLearned(playerId), [ask.id]: { sql, synced: true } });
    }
    return true;
  } catch {
    return false;
  }
}
