import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import campaign from '../content/campaign.json';
import { validateAcross } from '../datavault/sandbox';
import { gapFits, joined, judgeCode, shuffled, termFits } from './judge';
import { DISTRICTS } from './levels';
import { CITY, DISTRICTS as COUNT } from './progress';
import type { Task } from './types';

const all = DISTRICTS.flatMap((d) =>
  d.levels.flatMap((l) => l.tasks.map((t, i) => ({ where: `${l.id}.${i + 1}`, l, t }))),
);
const of = <K extends Task['k']>(k: K) =>
  all.filter((x) => x.t.k === k) as ((typeof all)[number] & { t: Extract<Task, { k: K }> })[];
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
}, 60000);
afterAll(() => db.close());

describe('niveles de los distritos', () => {
  it('son los 20 distritos y 120 niveles del catálogo, con sus mismos nombres e ids', () => {
    const city = DISTRICTS.slice(0, CITY);
    expect(DISTRICTS).toHaveLength(COUNT);
    expect(DISTRICTS.slice(CITY).flatMap((d) => d.levels.map((l) => l.id))).toEqual(
      campaign.optionalReact.map((l) => l.id),
    );
    expect(city.map((d) => d.name)).toEqual(
      campaign.campaign.districts.map((d) => ('name' in d ? d.name : (d as { title: string }).title)),
    );
    expect(city.flatMap((d) => d.levels.map((l) => l.id))).toEqual(campaign.campaign.levels.map((l) => l.id));
  });
  it('seis por distrito, con dos retos, y textos que se leen de un vistazo', () => {
    for (const d of DISTRICTS) {
      expect(d.levels, d.name).toHaveLength(6);
      expect.soft(d.place.length, d.name).toBeLessThanOrEqual(140);
    }
    for (const l of DISTRICTS.flatMap((d) => d.levels)) {
      expect(l.tasks.length, l.id).toBeGreaterThanOrEqual(2);
      expect.soft(l.say.length, `${l.id} say`).toBeLessThanOrEqual(150);
      expect.soft(l.learn.text.length, `${l.id} learn`).toBeLessThanOrEqual(260);
      for (const t of l.tasks) {
        expect.soft(t.task.length, `${l.id} ${t.task}`).toBeLessThanOrEqual(210);
        expect.soft(t.win.length, `${l.id} ${t.win}`).toBeLessThanOrEqual(150);
      }
    }
    expect(new Set(DISTRICTS.flatMap((d) => d.levels.map((l) => l.name))).size).toBe(DISTRICTS.length * 6);
  });
  it('código: la referencia enciende todo, el punto de partida no, y el ejemplo no es la respuesta', () => {
    for (const { where, l, t } of of('code')) {
      const good = judgeCode(t, t.ref);
      expect.soft(good.ok, `${where} ref: ${good.say}`).toBe(true);
      expect
        .soft(
          good.lights.some((x) => x.got !== 'nada'),
          `${where} sin valores`,
        )
        .toBe(true);
      expect.soft(judgeCode(t, t.start).ok, `${where} el inicio ya pasa`).toBe(false);
      expect(joined(t, l.learn.code).replace(/\s/g, ''), where).not.toBe(joined(t, t.ref).replace(/\s/g, ''));
      expect(new Set(t.cases.map((c) => c.label)).size, where).toBe(t.cases.length);
    }
  });
  it('SQL: la referencia corre en todos los datos y devuelve algo en los visibles', async () => {
    for (const { where, l, t } of of('sql')) {
      expect(t.setups.length, where).toBeGreaterThanOrEqual(2);
      const ok = await validateAcross(
        db,
        t.setups.map((sql, i) => ({ id: String(i), sql })),
        t.ref,
        t.ref,
      );
      expect(ok.visible.ok && ok.visible.rows.length, where).toBeGreaterThan(0);
      const demo = await validateAcross(
        db,
        t.setups.map((sql, i) => ({ id: String(i), sql })),
        l.learn.code,
        t.ref,
      ).catch(() => null);
      expect(demo?.verdicts.every((v) => v.ok) ?? false, `${where} el ejemplo resuelve el reto`).toBe(false);
    }
  }, 120000);
  it('huecos, consola, orden, opciones y errores tienen solución y no se resuelven solos', () => {
    for (const { where, t } of of('gap')) {
      expect(t.code.split('___').length - 1, where).toBe(t.gaps.length);
      for (const g of t.gaps) {
        expect(typeof g[0], `${where}: el primero es la solución`).toBe('string');
        expect(gapFits(g, String(g[0])), where).toBe(true);
        expect(gapFits(g, ''), where).toBe(false);
        expect(gapFits(g, 'xyz'), where).toBe(false);
      }
    }
    for (const { where, t } of of('term'))
      t.steps.forEach((s, i) => {
        expect(termFits(t, i, s.sample), `${where} ${s.sample}`).toBe(true);
        expect(termFits(t, i, 'hola'), where).toBe(false);
        expect(s.goal, where).not.toContain(s.sample);
      });
    for (const { where, t } of of('order')) {
      expect(new Set(t.lines).size, where).toBe(t.lines.length);
      expect(shuffled(t.lines.length)).not.toEqual(t.lines.map((_, i) => i));
    }
    for (const { where, t } of of('pick')) {
      expect(t.options.length, where).toBeGreaterThanOrEqual(2);
      t.options.forEach(([, reply], i) => {
        if (i !== t.ok) expect(reply?.length, `${where} ${i}`).toBeGreaterThan(15);
      });
    }
    for (const { where, t } of of('bug')) {
      expect(t.lines[t.bad]?.trim(), where).toBeTruthy();
      expect(t.miss.length, where).toBeGreaterThan(15);
    }
  });
});
