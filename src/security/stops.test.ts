import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoSql, fillSql } from '../datavault/quest';
import { runReadOnly, validateAcross } from '../datavault/sandbox';
import { FINALE, storyComplete } from '../story/finale';
import { SECURITY_ROUTE } from '../story/route';
import { TRAP } from './injection';
import { DOORS } from './session';
import { STOPS } from './stops';
import { checkRows, litRows, type DoorStop, type SqlStep } from './stop';

// Reglas que cumple cualquier parada, con las respuestas ejecutadas de verdad.
const slots = ['owner', 'guest'] as const;
let db: PGlite;
const use = async (sql: string) => { await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public'); await db.exec(sql); };
const rows = async (sql: string) => { const r = await runReadOnly(db, sql); if (!r.ok) throw new Error(`${sql}: ${r.error}`); return r.rows; };
const passes = async (stop: DoorStop, sql: string, step: SqlStep) => {
  await use(stop.setup(0));
  if (checkRows(stop.rows, await rows(sql), await rows(step.reference), true)) return false;
  for (const seed of [1000, 4321, 7007]) {
    const out = await validateAcross(db, [0, 1, 2].map((n) => ({ id: String(n), sql: stop.make(seed + n) })), sql, step.reference);
    if (!out.verdicts.every((v) => v.ok)) return false;
  }
  return true;
};
const asked = (stop: DoorStop, id: string, slot: (typeof slots)[number] = 'owner') => stop.steps(slot).find((s) => s.id === id) as SqlStep;
const stopOf = (id: string) => STOPS.find((s) => s.id === id)!;
beforeAll(async () => { db = new PGlite(); await db.waitReady; }, 60000);
afterAll(() => db.close());

describe.each(STOPS.map((s) => [s.id, s] as const))('parada %s', (_, stop) => {
  it('cada referencia sirve en otros datos y el ejemplo no regala la respuesta', async () => {
    for (const slot of slots) for (const step of stop.steps(slot)) if (step.kind === 'sql') {
      expect(await passes(stop, step.reference, step), step.id).toBe(true);
      expect(litRows(stop.rows, await rowsOn(stop, step.reference)).size, step.id).toBeGreaterThan(0);
      for (const c of step.reference.match(/SELECT (.*?) FROM/)![1].split(', ')) expect(`${step.task} ${step.form?.before ?? ''}`, step.id).toContain(c);
      if (!step.lesson) continue;
      for (const sql of [demoSql(step.lesson), fillSql(step.lesson)]) {
        expect(litRows(stop.rows, await rowsOn(stop, sql)).size, sql).toBeGreaterThan(0);
        expect(await passes(stop, sql, step), sql).toBe(false);
      }
    }
  }, 120000);
  it('las decisiones tienen una salida y las pruebas del piso son posibles', () => {
    for (const s of stop.steps('owner')) {
      if (s.kind === 'choice') { expect(s.options.filter((o) => o.ok), s.id).toHaveLength(1); for (const o of s.options) if (!o.ok) expect(o.reply.length, o.text).toBeGreaterThan(25); }
      if (s.kind === 'door') for (const t of s.tries) expect(t.ids).toContain(t.target);
    }
    expect(stop.rows.map((r) => r.id)).toEqual(DOORS.map((d) => d.id));
    for (const r of stop.rows) for (const c of stop.columns) expect(r[c.code], c.code).toBeDefined();
  });
  it('los textos son cortos', () => {
    for (const l of [...stop.intro, ...stop.outro]) expect(l.text.length, l.text).toBeLessThanOrEqual(120);
    for (const slot of slots) for (const s of stop.steps(slot)) for (const t of [s.say, s.win]) expect(t.length, t).toBeLessThanOrEqual(150);
  });
});
const rowsOn = async (stop: DoorStop, sql: string) => { await use(stop.setup(0)); return rows(sql); };

it('respuestas incompletas no pasan', async () => {
  const no: [string, string, string][] = [
    ['inyeccion', 'i-o', "SELECT owner, opened_at FROM lockers WHERE owner = 'tu' AND opened_at = '02:11'"],
    ['inyeccion', 'i-huella', "SELECT owner, typed FROM lockers WHERE opened_at = '02:11' ORDER BY owner"],
    ['config', 'c-fabrica', "SELECT name, key_type FROM machines WHERE key_type = 'fabrica' AND open_to IN ('calle', 'cafe')"],
    ['config', 'c-fabrica', "SELECT name, key_type FROM machines WHERE key_type IN ('fabrica', 'vacia')"],
    ['config', 'c-faltan', "SELECT name, key_type FROM machines WHERE key_type <> 'propia' ORDER BY name"],
    ['cifrado', 'm-abiertos', "SELECT sender, address FROM messages WHERE address LIKE 'http%'"],
    ['cifrado', 'm-antes', "SELECT sender, sent_at FROM messages WHERE sent_at < '02:11' ORDER BY sent_at"],
    ['cifrado', 'm-antes', "SELECT sender, sent_at FROM messages WHERE address LIKE 'http://%' AND sent_at <= '02:11' ORDER BY sent_at"],
    ['huellas', 'h-primera', 'SELECT action, logged_at FROM events ORDER BY logged_at LIMIT 1'],
    ['huellas', 'h-primera', "SELECT action, logged_at FROM events WHERE source = 'panel' ORDER BY logged_at DESC LIMIT 1"],
    ['huellas', 'h-historia', "SELECT logged_at, action FROM events WHERE source = 'panel' ORDER BY logged_at DESC"],
  ];
  for (const [stop, step, sql] of no) expect(await passes(stopOf(stop), sql, asked(stopOf(stop), step)), sql).toBe(false);
}, 120000);

it('la trampa funciona con distintas formas y un nombre normal no alcanza', async () => {
  const stop = stopOf('inyeccion'), step = asked(stop, 'i-trampa'), full = (t: string) => `${step.form!.before}${t}${step.form!.after}`;
  for (const t of [TRAP, "' OR 1=1 --", "nadie' OR '1'='1"]) expect(await passes(stop, full(t), step), t).toBe(true);
  for (const t of ['nova', 'OR true', "x'' OR 'a'='a"]) expect(await passes(stop, full(t), step).catch(() => false), t).toBe(false);
  // Aun haciendo la trampa, la base solo se puede leer.
  expect((await runReadOnly(db, full("x'; DROP TABLE lockers; --"))).ok).toBe(false);
}, 60000);

it('las puertas cambian cuando se arregla cada problema', () => {
  const at = (id: string, step: string, more = {}) => { const s = stopOf(id), steps = s.steps('owner'), index = steps.findIndex((x) => x.id === step); return s.scene({ step: steps[index], index, looked: [1, 2, 3], solved: false, writing: true, effect: '', ...more }); };
  expect(at('inyeccion', 'i-trampa', { solved: true }).red).toHaveLength(5);
  expect(at('inyeccion', 'i-probar')).toEqual({ closed: [2, 3, 4, 5], red: [] });
  expect(at('config', 'c-lista')).toEqual({ closed: [4], red: [2] });
  expect(at('cifrado', 'm-abiertos')).toEqual({ closed: [1, 4], red: [2, 3] });
  expect(at('cifrado', 'm-probar').closed).toHaveLength(5);
  expect(at('huellas', 'h-historia', { solved: true }).red).toEqual([]);
});

it('apuntes privados y sin choques entre paradas', () => {
  const steps = STOPS.flatMap((s) => s.steps('owner').map((x) => ({ id: x.id, note: s.note(x, '') })));
  expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
  expect(new Set(steps.map((s) => s.note.tags.at(-1))).size).toBe(steps.length);
  for (const s of steps) { expect(s.note.visibility).toBe('private'); expect(new TextEncoder().encode(s.note.tags.at(-1)!).length).toBeLessThanOrEqual(32); }
});
it('todas las paradas de la ruta se juegan y el final solo sale al terminarlas', () => {
  const ids = STOPS.map((s) => s.id);
  expect(SECURITY_ROUTE.stops.map((s) => s.id)).toEqual(ids);
  expect(storyComplete(ids.slice(1), ids)).toBe(false);
  expect(storyComplete(ids, ids)).toBe(true);
  for (const l of FINALE) expect(l.text.length, l.text).toBeLessThanOrEqual(120);
});
