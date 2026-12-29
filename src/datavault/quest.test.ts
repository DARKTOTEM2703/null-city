import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { SPAWNS, WALK_AREAS, ZONES, blockedAt, questArea, questZones } from '../game/walkAreas';
import { canonicalDataset, datasetSql, validationDatasets } from './datasets';
import { LABELS, noteFor, syncNotes, learn, loadLearned } from './notes';
import { CRATES, asksFor, demoSql, explainError, fillSql, litCrates, react } from './quest';
import { runReadOnly, validateAcross } from './sandbox';

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(datasetSql(canonicalDataset));
}, 60000);
const rows = async (sql: string) => {
  const r = await runReadOnly(db, sql);
  if (!r.ok) throw new Error(r.error);
  return r.rows;
};

describe('las cajas muestran la consulta', () => {
  it('WHERE enciende solo las que cumplen y ORDER BY las numera', async () => {
    expect([...litCrates(await rows('SELECT name FROM products WHERE stock = 0')).keys()]).toEqual([2, 4]);
    const lit = litCrates(await rows('SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock DESC, name'));
    expect([...lit.entries()].map(([id, l]) => [id, l.order])).toEqual([
      [3, 1],
      [6, 2],
      [2, 3],
      [4, 4],
    ]);
  });
  it('una cuenta no enciende cajas', async () =>
    expect(litCrates(await rows('SELECT count(*) FROM products')).size).toBe(0));
  it('cada petición se resuelve con su referencia y no con la anterior', async () => {
    for (const slot of ['owner', 'guest'] as const) {
      const asks = asksFor(slot);
      for (const [i, ask] of asks.entries()) {
        const want = await rows(ask.reference);
        expect(react(want, want, ask.strict), ask.id).toBeNull();
        if (i) expect(react(await rows(asks[i - 1].reference), want, ask.strict), ask.id).not.toBeNull();
      }
    }
  });
  it('Tía Pixel explica qué falló', async () => {
    const want = await rows('SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name');
    expect(
      react(await rows('SELECT name, stock FROM products WHERE stock < 5 ORDER BY name DESC'), want, true),
    ).toContain('orden');
    expect(react(await rows('SELECT name, stock FROM products'), want, true)).toContain('de más');
    expect(react(await rows('SELECT name FROM products WHERE stock < 5 ORDER BY stock, name'), want, true)).toContain(
      'stock',
    );
    for (const [sql, says] of [
      ['SELECT nombre FROM products', 'nombre'],
      ['SELECT name FROM cajas', 'cajas'],
      ['SELECT name FORM products', 'atoró'],
      ['DELETE FROM products', 'solo contesta'],
    ] as const) {
      const r = await runReadOnly(db, sql);
      expect(r.ok, sql).toBe(false);
      if (!r.ok) expect(explainError(r.error), r.error).toContain(says);
    }
  });
});

describe('el café durante el reto', () => {
  it('las cajas se pueden alcanzar, no se enciman y no atrapan a nadie', () => {
    const area = questArea(WALK_AREAS.cafe);
    for (const [x, y] of Object.values(SPAWNS.cafe)) expect(blockedAt(area, x, y)).toBe(false);
    for (const z of [...questZones(), ...ZONES.cafe]) {
      let free = 0;
      for (let x = z.x; x <= z.x + z.w; x += 4)
        for (let y = z.y; y <= z.y + z.h; y += 4) if (!blockedAt(area, x, y)) free++;
      expect(free, z.name).toBeGreaterThan(8);
    }
    const crates = questZones().filter((z) => z.name.startsWith('crate-'));
    expect(crates).toHaveLength(CRATES.length);
    for (const a of crates)
      for (const b of [...crates, ...ZONES.cafe])
        if (a !== b)
          expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.name}/${b.name}`).toBe(
            false,
          );
  });
});

describe('las peticiones estrictas', () => {
  it('no aceptan una respuesta copiada de las cajas visibles', async () => {
    const other = new PGlite();
    const sets = validationDatasets(7).map((d) => ({ id: d.id, sql: datasetSql(d) }));
    const ask = asksFor('owner')[3];
    const good = await validateAcross(other, sets, ask.reference, ask.reference);
    expect(good.verdicts.every((v) => v.ok)).toBe(true);
    const copied = await validateAcross(
      other,
      sets,
      "SELECT name, stock FROM products WHERE name IN ('Cable de datos','Mouse óptico','Monitor curvo','Terminal portátil') ORDER BY stock, name",
      ask.reference,
    );
    expect(copied.verdicts[0].ok).toBe(true);
    expect(copied.verdicts.some((v) => !v.ok)).toBe(true);
    await other.close();
  }, 60000);
});

describe('ejemplo, hueco y bitácora', () => {
  it('cada ejemplo enciende algo, el hueco se resuelve y ninguno regala la respuesta', async () => {
    for (const ask of [...asksFor('owner'), ...asksFor('guest')]) {
      if (ask.kind === 'individual') {
        expect(ask.lesson).toBeUndefined();
        continue;
      }
      const l = ask.lesson!,
        want = await rows(ask.reference),
        demo = await rows(demoSql(l)),
        fill = await rows(fillSql(l));
      expect(litCrates(demo).size, ask.id).toBeGreaterThan(0);
      expect(react(fill, fill, l.fill.strict), ask.id).toBeNull();
      expect(react(demo, fill, l.fill.strict), `${ask.id}: repetir el ejemplo no llena el hueco`).not.toBeNull();
      expect(react(demo, want, ask.strict), `${ask.id}: copiar el ejemplo`).not.toBeNull();
      expect(react(fill, want, ask.strict), `${ask.id}: copiar el hueco`).not.toBeNull();
    }
  });
  it('las etiquetas de la bitácora son las de las cajas', () =>
    expect(LABELS.map((l) => l.code)).toEqual(Object.keys(canonicalDataset.products[0]).filter((k) => k !== 'id')));
  it('anota una vez, en privado, y reintenta lo que no se pudo guardar', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
    const asks = asksFor('owner'),
      posted: ReturnType<typeof noteFor>[] = [];
    let online = false;
    const send = (async (_url: string, init?: RequestInit) => {
      if (!online) return new Response('', { status: 503 });
      if (init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)));
        return new Response('{"id":1}', { status: 201 });
      }
      return new Response(JSON.stringify(posted.map((n) => ({ ownerId: 'a', tags: n.tags }))));
    }) as typeof fetch;
    learn('a', 'nombres', 'SELECT name FROM products');
    learn('a', 'nombres', 'otra');
    expect(await syncNotes('a', '/api/notebook', 't', asks, noteFor, send)).toBe(false);
    online = true;
    expect(await syncNotes('a', '/api/notebook', 't', asks, noteFor, send)).toBe(true);
    mem.set(
      'nullcity:datavault:notes:a',
      JSON.stringify({ nombres: { sql: 'SELECT name FROM products', synced: false } }),
    ); // otro navegador
    expect(await syncNotes('a', '/api/notebook', 't', asks, noteFor, send)).toBe(true);
    expect(posted).toHaveLength(1);
    expect(posted[0].visibility).toBe('private');
    expect(posted[0].body).toContain('SELECT name FROM products');
    expect(loadLearned('a').nombres.synced).toBe(true);
    for (const a of asks) {
      const n = noteFor(a, 'x'.repeat(800));
      expect(new TextEncoder().encode(n.body).length).toBeLessThan(6000);
      expect(n.tags.every((t) => new TextEncoder().encode(t).length <= 32)).toBe(true);
      expect(new TextEncoder().encode(n.concept).length).toBeLessThan(100);
    }
    vi.unstubAllGlobals();
  });
});
