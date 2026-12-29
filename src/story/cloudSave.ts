// Avance en la cuenta: historia, lugar y misiones. El juego sigue escribiendo en el navegador y aquí se copia
// a la cuenta cuando cambia. Es avance narrativo, no evaluación. Si dos equipos avanzaron por separado, se combina.
import { API_BASE } from '../api';
import { loadNarrative, saveNarrative } from '../datavault/progress';
import { loadQuest, saveQuest } from '../datavault/quest';
import { DISTRICTS, loadPlayed, savePlayed, slotId, type Played } from '../academy/progress';
import { cleanPacked, loadMarks, mergePacked, packMarks, saveMarks, unpackMarks, type Packed } from '../academy/review';
import { STOPS } from '../security/stops';
import { STORY_STEPS, loadPlace, loadStory, savePlace, saveStory, type StoryStep, type Where } from './chapter1';

export type QuestState = { opened: number[]; step: number };
export type GameSave = {
  story: StoryStep;
  place: Where;
  done: string[];
  quests: Record<string, QuestState>;
  review: Packed;
};

type Slot = {
  id: string;
  mission: string;
  load: (p: string) => QuestState | null;
  save: (p: string, q: QuestState | null) => void;
};
const SLOTS: Slot[] = [
  {
    id: 'cafe',
    mission: 'datavault-1',
    load: (p) => {
      const q = loadQuest(p);
      return q.opened.length || q.ask ? { opened: q.opened, step: q.ask } : null;
    },
    save: (p, q) => saveQuest(p, q && { opened: q.opened, ask: q.step }),
  },
  ...STOPS.map((s): Slot => ({
    id: s.id,
    mission: s.mission,
    load: (p) => {
      const q = s.load(p);
      return q && { opened: q.looked, step: q.step };
    },
    save: (p, q) => s.save(p, q && { looked: q.opened, step: q.step }),
  })),
];

// Los niveles de distrito viajan como un registro por distrito: el servidor admite 32 registros y 64 misiones, y son 132 niveles.
const districts = Array.from({ length: DISTRICTS }, (_, i) => i + 1);
export function readSave(playerId: string): GameSave {
  const quests: GameSave['quests'] = {};
  for (const s of SLOTS) {
    const q = s.load(playerId);
    if (q) quests[s.id] = q;
  }
  const played = loadPlayed(playerId);
  for (const d of districts) if (played[d]) quests[slotId(d)] = { opened: played[d], step: played[d].length };
  const narrative = loadNarrative(playerId);
  return {
    story: loadStory(playerId),
    place: loadPlace(playerId),
    done: Object.keys(narrative)
      .filter((m) => narrative[m] === 'done')
      .sort(),
    quests,
    review: packMarks(loadMarks(playerId)),
  };
}
/** Escribe en el navegador. Los cargadores de siempre descartan después lo que no reconocen. */
export function applySave(playerId: string, save: GameSave) {
  saveStory(playerId, save.story);
  savePlace(playerId, save.place);
  for (const m of save.done) saveNarrative(playerId, m, 'done');
  for (const s of SLOTS) s.save(playerId, save.quests[s.id] ?? null);
  const played: Played = {};
  for (const d of districts) {
    const q = save.quests[slotId(d)];
    if (q) played[d] = q.opened;
  }
  savePlayed(playerId, played);
  saveMarks(playerId, unpackMarks(save.review));
}
/** Lo que llega de la red, con forma conocida y siempre en el mismo orden. */
export function cleanSave(v: unknown): GameSave | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Partial<GameSave>,
    quests: GameSave['quests'] = {};
  for (const id of [...SLOTS.map((x) => x.id), ...districts.map(slotId)]) {
    const q = s.quests?.[id];
    if (q && Array.isArray(q.opened) && Number.isInteger(q.step))
      quests[id] = { opened: q.opened.filter(Number.isInteger), step: q.step };
  }
  return {
    story: STORY_STEPS.includes(s.story!) ? s.story! : 'wake',
    place: (['home', 'city', 'cafe', 'roof', 'balcony'] as Where[]).includes(s.place!) ? s.place! : 'home',
    done: Array.isArray(s.done) ? s.done.filter((d) => typeof d === 'string').sort() : [],
    quests,
    review: cleanPacked(s.review),
  };
}
/** Gana lo más avanzado; el lugar es el de este equipo. */
export function mergeSaves(here: GameSave, there: GameSave): GameSave {
  const done = [...new Set([...here.done, ...there.done])].sort(),
    quests: GameSave['quests'] = {};
  for (const { id, mission } of SLOTS) {
    const a = here.quests[id],
      b = there.quests[id];
    // Terminada en un equipo y a medias en el otro: está terminada.
    if (a && b) quests[id] = b.step > a.step ? b : a;
    else if ((a || b) && !done.includes(mission)) quests[id] = a ?? b;
  }
  // De los distritos no se pierde nada: se juntan los de ambos equipos.
  for (const id of districts.map(slotId)) {
    const opened = [...new Set([...(here.quests[id]?.opened ?? []), ...(there.quests[id]?.opened ?? [])])].sort(
      (a, b) => a - b,
    );
    if (opened.length) quests[id] = { opened, step: opened.length };
  }
  return {
    story: STORY_STEPS.indexOf(there.story) > STORY_STEPS.indexOf(here.story) ? there.story : here.story,
    place: here.place,
    done,
    quests,
    review: mergePacked(here.review, there.review),
  };
}

const EMPTY = JSON.stringify({ story: 'wake', place: 'home', done: [], quests: {}, review: {} } satisfies GameSave);
/** Última versión que se sabe guardada en la cuenta. */
type Meta = { rev: number; json: string };
const metaKey = (p: string) => `nullcity:save:${p}`;
function loadMeta(p: string): Meta {
  try {
    const m = JSON.parse(localStorage.getItem(metaKey(p)) ?? 'null') as Meta | null;
    if (m && Number.isInteger(m.rev) && typeof m.json === 'string') return m;
  } catch {
    /* como si nunca se hubiera guardado */
  }
  return { rev: 0, json: EMPTY };
}
const storeMeta = (p: string, m: Meta) => {
  try {
    localStorage.setItem(metaKey(p), JSON.stringify(m));
  } catch {
    /* se reintenta */
  }
};
export const savePending = (p: string) => JSON.stringify(readSave(p)) !== loadMeta(p).json;

const URL_SAVE = `${API_BASE}/api/save`;
const headers = (token: string) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });
/** Al entrar: trae lo de la cuenta. Si no hay conexión, se juega con lo que hay aquí. */
export async function openSave(playerId: string, token: string, send: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await send(URL_SAVE, { headers: headers(token), signal: AbortSignal.timeout(6000) });
    if (!res.ok) return false;
    const { rev, save } = (await res.json()) as { rev: number; save: unknown };
    const there = cleanSave(save),
      meta = loadMeta(playerId);
    if (!there) {
      if (meta.rev) storeMeta(playerId, { rev: 0, json: EMPTY });
      return true;
    }
    if (rev === meta.rev) return true;
    applySave(playerId, savePending(playerId) ? mergeSaves(readSave(playerId), there) : there);
    storeMeta(playerId, { rev, json: JSON.stringify(there) });
    return true;
  } catch {
    return false;
  }
}
/** Sube lo que cambió. Devuelve false si quedó pendiente. onMerge: llegó avance de otro equipo. */
export async function pushSave(
  playerId: string,
  token: string,
  onMerge: () => void = () => {},
  leaving = false,
  send: typeof fetch = fetch,
): Promise<boolean> {
  try {
    for (let tries = 0; tries < 3; tries++) {
      const save = readSave(playerId),
        json = JSON.stringify(save),
        meta = loadMeta(playerId);
      if (json === meta.json) return true;
      const res = await send(URL_SAVE, {
        method: 'PUT',
        headers: headers(token),
        body: JSON.stringify({ base: meta.rev, save }),
        keepalive: leaving,
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok && res.status !== 409) return false;
      const reply = (await res.json()) as { rev: number; save?: unknown };
      if (res.ok) {
        storeMeta(playerId, { rev: reply.rev, json });
        return true;
      }
      const there = cleanSave(reply.save);
      if (!there) return false;
      applySave(playerId, mergeSaves(readSave(playerId), there));
      storeMeta(playerId, { rev: reply.rev, json: JSON.stringify(there) });
      onMerge();
    }
  } catch {
    /* se reintenta */
  }
  return false;
}

/** Mientras se juega: revisa cada dos segundos y medio; si falla, espera más. Al cerrar la pestaña hace un último intento. */
export function keepSaved(playerId: string, token: string, onMerge: () => void): () => void {
  let timer = 0,
    live = true;
  const tick = async () => {
    const ok = await pushSave(playerId, token, onMerge);
    if (live) timer = window.setTimeout(tick, ok ? 2500 : 15000);
  };
  const leave = () => void pushSave(playerId, token, undefined, true);
  timer = window.setTimeout(tick, 1000);
  window.addEventListener('pagehide', leave);
  return () => {
    live = false;
    clearTimeout(timer);
    window.removeEventListener('pagehide', leave);
  };
}
