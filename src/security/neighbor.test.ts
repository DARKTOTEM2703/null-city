import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runReadOnly, validateAcross } from '../datavault/sandbox';
import { demoSql, fillSql } from '../datavault/quest';
import {
  HOUSES,
  INTRO,
  MINE,
  NEIGHBOR_STOP,
  NOVA,
  OUTRO,
  housesSql,
  makeHouses,
  neighborNote,
  neighborSteps,
} from './neighbor';
import { DOORS, SESSION_STOP } from './session';
import { checkRows, litRows, type SceneState, type SqlStep } from './stop';

let db: PGlite;
const rows = async (sql: string) => {
  const r = await runReadOnly(db, sql);
  if (!r.ok) throw new Error(`${sql}: ${r.error}`);
  return r.rows;
};
const lit = async (sql: string) => [...litRows(HOUSES, await rows(sql)).keys()];
const sqlSteps = (slot: 'owner' | 'guest') => neighborSteps(slot).filter((s): s is SqlStep => s.kind === 'sql');
beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
  await db.exec(housesSql(HOUSES));
}, 60000);
afterAll(() => db.close());

describe('las preguntas de «La puerta de al lado»', () => {
  it('el ejemplo y el hueco abren una casa cada uno y ninguno regala la respuesta', async () => {
    const step = sqlSteps('owner')[0],
      l = step.lesson!,
      want = await rows(step.reference);
    expect(await lit(demoSql(l))).toEqual([MINE]);
    expect(await lit(fillSql(l))).toEqual([NOVA]);
    expect(await lit(step.reference)).toEqual([4]);
    for (const sql of [demoSql(l), fillSql(l)]) expect(checkRows(HOUSES, await rows(sql), want, true)).not.toBeNull();
    // Lo que Bit afirma: con tu cuenta, la casa 3 no contesta.
    expect(await lit("SELECT owner, inside FROM houses WHERE id = 3 AND owner = 'tu'")).toEqual([]);
  });
  it('el rastro de las 02:11 son tres casas, y cada condición sola no basta para ambas personas', async () => {
    for (const slot of ['owner', 'guest'] as const)
      expect(await lit(sqlSteps(slot)[1].reference), slot).toEqual([3, 4, 1]);
  });
  it('en otras calles hacen falta las dos condiciones', async () => {
    for (const seed of [11, 12, 500, 501]) {
      const sets = [0, 1, 2].map((n) => ({ id: String(n), sql: housesSql(makeHouses(seed + n)) }));
      const passes = async (sql: string, ref: string) =>
        (await validateAcross(db, sets, sql, ref)).verdicts.every((v) => v.ok);
      const pixel = sqlSteps('owner')[0].reference;
      expect(await passes(pixel, pixel)).toBe(true);
      expect(await passes(pixel.replace(/ AND .*/, ''), pixel)).toBe(false);
      expect(await passes(pixel.replace('id = 4 AND ', ''), pixel)).toBe(false);
      expect(await passes(pixel.replace('AND', 'OR'), pixel)).toBe(false);
      for (const slot of ['owner', 'guest'] as const) {
        const ref = sqlSteps(slot)[1].reference;
        expect(await passes(ref, ref)).toBe(true);
        expect(await passes(ref.replace(/ AND .* ORDER/, ' ORDER'), ref)).toBe(false);
        expect(await passes(ref.replace(/WHERE .* AND /, 'WHERE '), ref)).toBe(false);
      }
    }
    await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await db.exec(housesSql(HOUSES));
  }, 60000);
});

describe('lo que se ve en las puertas', () => {
  const steps = neighborSteps('owner');
  const scene = (index: number, more: Partial<SceneState> = {}) =>
    NEIGHBOR_STOP.scene({
      step: steps[index],
      index,
      looked: [1, 3],
      solved: false,
      writing: true,
      effect: '',
      ...more,
    });
  it('las ajenas que se abrieron quedan en rojo hasta que la regla las cierra', () => {
    expect(scene(0)).toEqual({ closed: [], red: [3] });
    expect(scene(1, { solved: true, writing: false }).closed).toEqual([]);
    expect(scene(1, { solved: true })).toEqual({ closed: [2, 3, 4, 5], red: [] });
    expect(scene(2)).toEqual({ closed: [2, 3, 4, 5], red: [] });
  });
  it('quitar todos los permisos también te deja fuera; no quitar ninguno deja borrar', () => {
    expect(scene(3, { effect: 'locked' }).closed).toEqual([1, 2, 3, 4, 5]);
    expect(scene(3, { effect: 'loose' }).red).toEqual([1, 3, 4, 5]);
  });
  it('se prueba que la ajena no abre y que la propia sí', () => {
    const step = steps[2];
    if (step.kind !== 'door') throw new Error('debe ser de puertas');
    expect(step.tries.map((t) => t.ids.includes(MINE))).toEqual([false, true]);
    for (const t of step.tries) {
      expect(t.ids).toContain(t.target);
      expect(scene(2).closed.includes(t.target)).toBe(t.target !== MINE);
    }
  });
});

it('cada decisión tiene una sola salida correcta y las demás explican por qué no', () => {
  for (const s of neighborSteps('owner'))
    if (s.kind === 'choice') {
      expect(
        s.options.filter((o) => o.ok),
        s.id,
      ).toHaveLength(1);
      for (const o of s.options) if (!o.ok) expect(o.reply.length, o.text).toBeGreaterThan(30);
    }
});
it('los textos son cortos', () => {
  for (const l of [...INTRO, ...OUTRO]) expect(l.text.length, l.text).toBeLessThanOrEqual(120);
  for (const s of [...neighborSteps('owner'), ...neighborSteps('guest')])
    for (const t of [s.say, s.win]) expect(t.length, t).toBeLessThanOrEqual(150);
});
it('los apuntes son privados, caben y no chocan con los de otra parada', () => {
  const tags = [
    ...neighborSteps('owner').map((s) => neighborNote(s, '')),
    ...SESSION_STOP.steps('owner').map((s) => SESSION_STOP.note(s, '')),
  ].map((n) => {
    expect(n.visibility).toBe('private');
    return n.tags.at(-1)!;
  });
  expect(new Set(tags).size).toBe(tags.length);
  for (const t of tags) expect(new TextEncoder().encode(t).length).toBeLessThanOrEqual(32);
  const ids = [...neighborSteps('owner'), ...SESSION_STOP.steps('owner')].map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
});
it('hay una puerta dibujada por cada casa', () => expect(HOUSES.map((h) => h.id)).toEqual(DOORS.map((d) => d.id)));
