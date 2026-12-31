import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validateAcross } from '../../datavault/sandbox';
import { gapFits, judgeCode } from '../judge';
import { FALLOS } from './fallos';

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
}, 60000);
afterAll(() => db.close());

const tasks = FALLOS.flatMap((l) => l.tasks.map((t) => ({ l, t })));

describe('fallas reales', () => {
  it('siete lecciones, cada una con pregunta de comprensión y ejercicio comprobable', () => {
    expect(FALLOS.map((l) => l.id)).toEqual(['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7']);
    for (const l of FALLOS) {
      expect(l.tasks[0].k, l.id).toBe('pick');
      expect(['code', 'gap', 'sql'], l.id).toContain(l.tasks[1].k);
      expect.soft(l.say.length, `${l.id} say`).toBeLessThanOrEqual(150);
      expect.soft(l.learn.text.length, `${l.id} learn`).toBeLessThanOrEqual(260);
      for (const t of l.tasks) {
        expect.soft(t.task.length, `${l.id} ${t.task}`).toBeLessThanOrEqual(210);
        expect.soft(t.win.length, `${l.id} ${t.win}`).toBeLessThanOrEqual(150);
      }
    }
  });
  it('las soluciones pasan y los puntos de partida no', () => {
    for (const { l, t } of tasks) {
      if (t.k === 'code') {
        const good = judgeCode(t, t.ref);
        expect.soft(good.ok, `${l.id}: ${good.say}`).toBe(true);
        expect.soft(judgeCode(t, t.start).ok, `${l.id} el inicio ya pasa`).toBe(false);
      }
      if (t.k === 'gap')
        for (const g of t.gaps) {
          expect(gapFits(g, String(g[0])), l.id).toBe(true);
          expect(gapFits(g, ''), l.id).toBe(false);
        }
      if (t.k === 'pick') for (const [, reply] of t.options.slice(1)) expect(reply?.length).toBeGreaterThan(15);
    }
  });
  it('SQL: la referencia corre con todos los datos y los atajos no', async () => {
    const wrong: Record<string, string> = {
      F3: 'SELECT SUM(precio_enviado * cantidad) AS total FROM carrito',
      F7: "SELECT id FROM ventas WHERE creado LIKE '2030-03-10%' ORDER BY id",
    };
    for (const { l, t } of tasks) {
      if (t.k !== 'sql') continue;
      const setups = t.setups.map((sql, i) => ({ id: String(i), sql }));
      const good = await validateAcross(db, setups, t.ref, t.ref);
      expect(good.visible.ok && good.visible.rows.length, l.id).toBeGreaterThan(0);
      const bad = await validateAcross(db, setups, wrong[l.id], t.ref);
      expect(
        bad.verdicts.every((v) => v.ok),
        l.id,
      ).toBe(false);
    }
  }, 60000);
});
