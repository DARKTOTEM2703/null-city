import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { runReadOnly, validateAcross } from '../datavault/sandbox';
import { demoSql, fillSql } from '../datavault/quest';
import {
  DOORS,
  INTRO,
  INTRUDER,
  OUTRO,
  SESSIONS,
  checkDoors,
  litDoors,
  loadSession,
  makeSessions,
  saveSession,
  sessionNote,
  sessionsSql,
  stepsFor,
} from './session';
import type { SqlStep } from './stop';
import { SPAWNS, WALK_AREAS, ZONES, blockedAt, resolveMove } from '../game/walkAreas';
import { HOME_STAGE, stageArea, stageZones } from './stage';

let db: PGlite;
const use = async (rows = SESSIONS) => {
  await db.exec('DROP TABLE IF EXISTS sessions');
  await db.exec(sessionsSql(rows));
};
const rows = async (sql: string) => {
  const r = await runReadOnly(db, sql);
  if (!r.ok) throw new Error(`${sql}: ${r.error}`);
  return r.rows;
};
const all = [...stepsFor('owner'), ...stepsFor('guest')];
const sqlSteps = (slot: 'owner' | 'guest') => stepsFor(slot).filter((s): s is SqlStep => s.kind === 'sql');
beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
}, 60000);
afterAll(() => db.close());

describe('las preguntas de «La sesión abierta»', () => {
  beforeEach(() => use());
  it('el ejemplo y el hueco encienden puertas y ninguno regala la respuesta', async () => {
    const step = sqlSteps('owner')[0],
      l = step.lesson!,
      demo = await rows(demoSql(l)),
      fill = await rows(fillSql(l)),
      want = await rows(step.reference);
    expect(litDoors(demo).size).toBe(3);
    expect([...litDoors(fill).keys()]).toEqual([4]);
    expect(checkDoors(demo, fill, false)).not.toBeNull();
    expect(checkDoors(demo, want, true)).not.toBeNull();
    expect(checkDoors(fill, want, true)).not.toBeNull();
  });
  it('la pregunta de las 02:16 señala solo la puerta del intruso', async () => {
    expect([...litDoors(await rows(sqlSteps('owner')[0].reference)).keys()]).toEqual([INTRUDER]);
  });
  it('al final solo quedan la computadora y el teléfono', async () => {
    await use(SESSIONS.filter((s) => s.id !== INTRUDER));
    for (const slot of ['owner', 'guest'] as const)
      expect([...litDoors(await rows(sqlSteps(slot)[1].reference)).keys()].sort(), slot).toEqual([4, 5]);
  });
  it('explica qué falta', async () => {
    const want = await rows(sqlSteps('owner')[0].reference);
    expect(checkDoors(await rows('SELECT device FROM sessions'), want, true)).toContain('4 puertas de más');
    expect(checkDoors(await rows("SELECT device FROM sessions WHERE last_used = '02:16'"), want, true)).toContain(
      '«place»',
    );
    expect(
      checkDoors(await rows("SELECT place, device FROM sessions WHERE last_used = '02:16'"), want, true),
    ).toContain('device, place');
    expect(checkDoors(await rows("SELECT device FROM sessions WHERE place = 'luna'"), want, true)).toContain(
      'No se encendió ninguna',
    );
    expect(checkDoors(await rows('SELECT count(*) FROM sessions'), want, true)).toContain('no son puertas');
  });
});

it('en otras cuentas no pasan los nombres copiados ni una condición parecida', async () => {
  const sets = [11, 12, 13].map((n) => ({ id: String(n), sql: sessionsSql(makeSessions(n)) }));
  const passes = async (sql: string, ref: string) =>
    (await validateAcross(db, sets, sql, ref)).verdicts.every((v) => v.ok);
  for (const slot of ['owner', 'guest'] as const) {
    for (const s of sqlSteps(slot)) expect(await passes(s.reference, s.reference), s.id).toBe(true);
    const own = sqlSteps(slot)[1].reference;
    expect(await passes(own.replace('>', '>='), own)).toBe(false);
    expect(
      await passes(own.replace(/WHERE .* ORDER/, "WHERE device IN ('Tableta del café','Consola vieja') ORDER"), own),
    ).toBe(false);
  }
  const find = sqlSteps('owner')[0].reference;
  expect(await passes(find.replace(/WHERE.*/, "WHERE place = 'calle'"), find)).toBe(false);
}, 60000);

it('cada decisión tiene una sola salida correcta y las demás explican por qué no', () => {
  for (const s of all)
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
  for (const s of all) for (const t of [s.say, s.win]) expect(t.length, t).toBeLessThanOrEqual(150);
});
it('los apuntes caben en la bitácora y son privados', () => {
  const size = (t: string) => new TextEncoder().encode(t).length;
  for (const s of all) {
    const n = sessionNote(s, 'x'.repeat(800));
    expect(n.visibility).toBe('private');
    expect(size(n.body)).toBeLessThan(6000);
    expect(size(n.concept)).toBeLessThan(100);
    for (const t of n.tags) expect(size(t)).toBeLessThanOrEqual(32);
  }
  expect(new Set(stepsFor('owner').map((s) => sessionNote(s, '').tags.at(-1))).size).toBe(5);
});
it('retoma el avance y descarta lo que no reconoce', () => {
  const mem = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  });
  expect(loadSession('a')).toBeNull();
  saveSession('a', { looked: [1, 99], step: 2 });
  expect(loadSession('a')).toEqual({ looked: [1], step: 2 });
  saveSession('a', { looked: [], step: 9 });
  expect(loadSession('a')).toBeNull();
  vi.unstubAllGlobals();
});

it('las puertas tienen piso enfrente, no se enciman y dejan pasar', () => {
  const area = stageArea(WALK_AREAS.home, HOME_STAGE),
    zones = stageZones(HOME_STAGE);
  expect(zones).toHaveLength(DOORS.length);
  for (const z of zones) {
    expect(blockedAt(area, z.x + z.w / 2, z.y + 32), z.name).toBe(false);
    for (const o of [...zones, ...ZONES.home])
      if (o !== z)
        expect(z.x < o.x + o.w && o.x < z.x + z.w && z.y < o.y + o.h && o.y < z.y + z.h, `${z.name}/${o.name}`).toBe(
          false,
        );
  }
  for (const [x, y] of Object.values(SPAWNS.home)) expect(blockedAt(area, x, y)).toBe(false);
  // Entre la segunda y la tercera se puede subir hasta la computadora.
  let y = 392;
  for (let i = 0; i < 200; i++) y = resolveMove(area, 413, y, 413, y - 2).y;
  expect(y).toBeLessThan(200);
});
