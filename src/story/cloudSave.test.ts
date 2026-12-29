import { beforeEach, expect, it, vi } from 'vitest';
import {
  applySave,
  cleanSave,
  mergeSaves,
  openSave,
  pushSave,
  readSave,
  savePending,
  type GameSave,
} from './cloudSave';
import { loadPlayed, savePlayed } from '../academy/progress';
import { loadMarks, mark, saveMarks } from '../academy/review';
import { savePlace, saveStory } from './chapter1';
import { STOPS } from '../security/stops';

vi.mock('../api', () => ({ API_BASE: '' }));
/** Un navegador por equipo y una cuenta en memoria con la misma regla de versiones que Go. */
const devices = new Map<string, Map<string, string>>();
let on = '';
const use = (name: string) => {
  on = name;
  if (!devices.has(name)) devices.set(name, new Map());
};
vi.stubGlobal('localStorage', {
  getItem: (k: string) => devices.get(on)!.get(k) ?? null,
  setItem: (k: string, v: string) => void devices.get(on)!.set(k, v),
  removeItem: (k: string) => void devices.get(on)!.delete(k),
});
let cloud: { rev: number; save: GameSave | null },
  puts = 0,
  online = true;
const send = (async (_: string, init: RequestInit = {}) => {
  if (!online) throw new TypeError('Failed to fetch');
  const reply = (status: number, body: unknown) => ({
    ok: status === 200,
    status,
    json: async () => JSON.parse(JSON.stringify(body)),
  });
  if (init.method !== 'PUT') return reply(200, cloud);
  puts++;
  const { base, save } = JSON.parse(String(init.body));
  if (cloud.save && base !== cloud.rev) return reply(409, cloud);
  cloud = { rev: cloud.save ? cloud.rev + 1 : 1, save };
  return reply(200, { rev: cloud.rev });
}) as unknown as typeof fetch;
const districts = Array.from({ length: 22 }, (_, i) => i + 1);
const open = () => openSave('ana', 't', send);
const push = (merged?: () => void) => pushSave('ana', 't', merged, false, send);
beforeEach(() => {
  devices.clear();
  cloud = { rev: 0, save: null };
  puts = 0;
  online = true;
  use('pc');
});

const HALF: GameSave = {
  story: 'done',
  place: 'cafe',
  done: ['datavault-1', 'sesion-1'],
  quests: { permisos: { opened: [1, 2, 3], step: 2 } },
  review: { '1-2': [1, 29_000_000, 0] },
};

it('otro equipo continúa donde se quedó', async () => {
  applySave('ana', HALF);
  expect(await push()).toBe(true);
  use('tel');
  expect(await open()).toBe(true);
  expect(readSave('ana')).toEqual(HALF);
  expect(savePending('ana')).toBe(false);
});
it('quien ya jugaba antes de esta versión sube su avance, y sin cambios no manda nada', async () => {
  applySave('ana', HALF);
  await open();
  await push();
  await push();
  await push();
  expect(puts).toBe(1);
  expect(cloud.save).toEqual(HALF);
});
it('sin conexión se sigue jugando y se sube después', async () => {
  online = false;
  saveStory('ana', 'nova');
  expect(await open()).toBe(false);
  expect(await push()).toBe(false);
  expect(savePending('ana')).toBe(true);
  online = true;
  expect(await push()).toBe(true);
  expect(cloud.save!.story).toBe('nova');
});
it('si los dos equipos avanzaron por separado, no se pierde lo de ninguno', async () => {
  applySave('ana', HALF);
  await push();
  use('tel');
  await open();
  STOPS[1].save('ana', { looked: [1, 2, 3], step: 4 });
  savePlace('ana', 'roof');
  await push();
  use('pc');
  savePlace('ana', 'home');
  applySave('ana', { ...readSave('ana'), done: ['otra-1'] });
  const merged = vi.fn();
  expect(await push(merged)).toBe(true);
  expect(merged).toHaveBeenCalledOnce();
  expect(cloud.save).toEqual({
    story: 'done',
    place: 'home',
    done: ['datavault-1', 'otra-1', 'sesion-1'],
    quests: { permisos: { opened: [1, 2, 3], step: 4 } },
    review: HALF.review,
  });
});
it('repetir el capítulo 1 también se guarda', async () => {
  applySave('ana', HALF);
  await push();
  saveStory('ana', 'wake');
  await push();
  use('tel');
  await open();
  expect(readSave('ana').story).toBe('wake');
});
it('una misión terminada en un equipo no revive a medias', () => {
  const finished: GameSave = { ...HALF, done: [...HALF.done, 'permisos-1'], quests: {} };
  expect(mergeSaves(HALF, finished).quests).toEqual({});
  expect(mergeSaves(finished, HALF).quests).toEqual({});
});
it('cada cuenta tiene su avance y lo que no se reconoce se descarta', () => {
  applySave('ana', HALF);
  expect(readSave('luz')).toEqual({ story: 'wake', place: 'home', done: [], quests: {}, review: {} });
  expect(cleanSave(null)).toBeNull();
  expect(
    cleanSave({ story: 'x', place: 7, done: 'no', quests: { cafe: { opened: 'a' }, raro: { opened: [], step: 1 } } }),
  ).toEqual({ story: 'wake', place: 'home', done: [], quests: {}, review: {} });
});
it('las luces de los distritos se juntan entre equipos y la ciudad completa cabe en el guardado del servidor', async () => {
  savePlayed('ana', { 1: [1, 2] });
  await push();
  use('tel');
  await open();
  savePlayed('ana', { 1: [1, 2, 4], 9: [3] });
  await push();
  use('pc');
  savePlayed('ana', { 1: [1, 2, 3] });
  await push();
  expect(loadPlayed('ana')).toEqual({ 1: [1, 2, 3, 4], 9: [3] });
  savePlayed('ana', Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i + 1, [1, 2, 3, 4, 5, 6]])));
  for (const s of STOPS) s.save('ana', { looked: [1, 2, 3, 4, 5], step: 2 });
  saveMarks(
    'ana',
    Object.fromEntries(
      districts.flatMap((d) => [1, 2, 3, 4, 5, 6].map((i) => [`${d}-${i}`, { box: 5, due: 6e12 - 1, miss: 999 }])),
    ),
  );
  const full = readSave('ana');
  expect(Object.keys(full.review)).toHaveLength(132);
  expect(Object.keys(full.quests).length).toBeLessThanOrEqual(32); // server-go/player_save.go
  expect(new TextEncoder().encode(JSON.stringify({ base: 999, save: full })).length).toBeLessThan(8192);
});
it('el repaso viaja: de cada nivel queda el más reciente, y lo mal formado se descarta', async () => {
  const DAY = 86_400_000,
    T = 20_000 * DAY,
    a = { d: 1, i: 1 },
    b = { d: 2, i: 3 };
  // En la compu el nivel 1-1 va muy adelantado; después, en el teléfono, costó trabajo.
  let pc = {};
  for (let n = 0; n < 4; n++) pc = mark(pc, a, 0, T);
  saveMarks('ana', pc);
  await push();
  use('tel');
  await open();
  expect(loadMarks('ana')).toEqual(pc);
  saveMarks('ana', mark(loadMarks('ana'), a, 5, T + DAY));
  await push();
  use('pc');
  saveMarks('ana', mark(loadMarks('ana'), b, 0, T));
  await push();
  for (const device of ['pc', 'tel']) {
    use(device);
    await open();
    expect(loadMarks('ana')['1-1']).toEqual({ box: 0, miss: 5, due: T + 2 * DAY });
    expect(loadMarks('ana')['2-3'].due).toBe(T + DAY);
    expect(savePending('ana')).toBe(false);
  }
  const review = { '1-1': [0, 5, 0], '1-7': [0, 5, 0], '2-1': [9, 5, 0], '2-2': [0, -5, 0], '2-3': 'x', '2-4': [0, 5] };
  expect(cleanSave({ ...HALF, review })!.review).toEqual({ '1-1': [0, 5, 0] });
});
