import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import campaign from '../content/campaign.json';
import { validateAcross } from '../datavault/sandbox';
import { gapFits, joined, judgeCode, judgeTrace, shuffled, termFits, traceAnswers } from './judge';
import { DISTRICTS } from './levels';
import { BACKEND } from './levels/backend';
import { INCIDENTS } from './levels/incidents';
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
  it('seguir el código: cada caso tiene una respuesta que se puede teclear, y equivocarse no la revela', () => {
    for (const { where, l, t } of of('trace')) {
      const right = traceAnswers(t);
      expect(judgeTrace(t, right), where).toMatchObject({ ok: true, say: t.win });
      expect(t.cases.length, where).toBeGreaterThanOrEqual(3);
      right.forEach((a, i) => {
        expect(a.length, `${where} ${t.cases[i].label}`).toBeGreaterThan(0);
        expect(a.length, `${where} ${t.cases[i].label}`).toBeLessThanOrEqual(24);
        expect(l.learn.code, where).not.toContain(t.cases[i].call);
      });
      const wrong = judgeTrace(t, ['zz', ...right.slice(1)]);
      expect(wrong.ok, where).toBe(false);
      expect(
        wrong.lights.filter((x) => x.on),
        where,
      ).toHaveLength(right.length - 1);
      expect(wrong.say, where).not.toContain(`«${right[0]}»`);
      expect(
        judgeTrace(t, []).lights.some((x) => x.on),
        where,
      ).toBe(false);
    }
    const t = of('trace').find((x) => traceAnswers(x.t).includes('[BAR, SOL]'))!.t;
    expect(judgeTrace(t, ['[BAR,SOL]', '[ CINE ]', '3', 'false']).ok).toBe(true);
    const d = of('trace').find((x) => traceAnswers(x.t).includes('2.0'))!.t;
    expect(judgeTrace(d, ['2', '3', '2.75', '2']).say).toContain('¿Es entero o double?');
  });
  it('en los distritos 1 a 8 no se repite siempre lo mismo: cada nivel mezcla dos formas de practicar', () => {
    const first = DISTRICTS.slice(0, 8).flatMap((d) => d.levels);
    for (const l of first) expect(new Set(l.tasks.map((t) => t.k)).size, l.id).toBeGreaterThan(1);
    // Escribir sigue siendo la mitad: todos los niveles tienen su parte de código propio.
    for (const l of first)
      expect(
        l.tasks.filter((t) => t.k === 'code'),
        l.id,
      ).toHaveLength(1);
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
  it('incidentes: todos entran a un nivel y explican cada fallo', () => {
    const levels = new Map(DISTRICTS.flatMap((d) => d.levels.map((l) => [l.id, l] as const)));
    for (const [id, t] of Object.entries(INCIDENTS)) {
      expect(levels.get(id)?.tasks, id).toContain(t);
      if (t.k === 'code') expect(t.hints?.length, id).toBeGreaterThan(0);
      else expect(['pick', 'bug'], id).toContain(t.k);
    }
  });
  it('el préstamo repetido: sumar por material sirve de varias formas; revisar renglón por renglón, no', () => {
    const t = INCIDENTS['D12-N3'];
    if (t.k !== 'code') throw new Error('se esperaba código');
    const bad = judgeCode(t, t.start);
    expect(bad.say).toContain('repetido 3 y 3');
    const merge = t.start
      .replace('for (', 'Map<String, Integer> van = new HashMap<>();\n  for (')
      .replace('if (cuantas[i] >', 'van.merge(pieza[i], cuantas[i], (a, b) -> a + b);\n    if (van.get(pieza[i]) >');
    const discount = `boolean alcanza(String[] pieza, int[] cuantas, Map<String, Integer> hay) {
  for (int i = 0; i < pieza.length; i++) {
    int queda = hay.getOrDefault(pieza[i], 0) - cuantas[i];
    if (queda < 0) return false;
    hay.put(pieza[i], queda);
  }
  return true;
}`;
    for (const code of [merge, discount]) expect(judgeCode(t, code).ok, code).toBe(true);
  });
  it('Java de trabajo: cada reto entra a su nivel, el código da pistas y acepta otra forma de resolverlo', () => {
    const levels = new Map(DISTRICTS.flatMap((d) => d.levels.map((l) => [l.id, l] as const)));
    for (const [id, tasks] of Object.entries(BACKEND))
      for (const t of tasks) {
        expect(levels.get(id)?.tasks, id).toContain(t);
        if (t.k === 'code') expect(t.hints?.length, id).toBeGreaterThan(0);
      }
    const solve = (id: string, from: string, to: string) => {
      const t = BACKEND[id].find((x) => x.k === 'code');
      if (t?.k !== 'code') throw new Error(`${id} sin código`);
      const other = t.ref.replace(from, to);
      expect(other, id).not.toBe(t.ref);
      expect(judgeCode(t, other).ok, other).toBe(true);
    };
    solve(
      'D10-N2',
      'if (vistos.add(id)) total += monto;',
      'if (!vistos.contains(id)) {\n      vistos.add(id);\n      total += monto;\n    }',
    );
    solve(
      'D12-N5',
      'ahora < vence && versionToken == versionUsuario',
      '!(ahora >= vence || versionToken != versionUsuario)',
    );
    solve(
      'D19-N5',
      'int ms = 100;\n  for (int i = 1; i < intento; i++) ms *= 2;',
      'int ms = 100 * (int) Math.pow(2, intento - 1);',
    );
  });
});
