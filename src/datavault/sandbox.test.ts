import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { canonicalDataset, datasetSql, makeDataset, validationDatasets } from './datasets';
import { precheck, runReadOnly, validateAcross } from './sandbox';

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(datasetSql(canonicalDataset));
}, 30000);

describe('sandbox de solo lectura', () => {
  it('ejecuta SELECT y devuelve filas planas', async () => {
    const r = await runReadOnly(db, 'SELECT count(*) AS n FROM products');
    expect(r).toEqual({ ok: true, rows: [{ n: 6 }], truncated: false });
  });
  it('rechaza escritura directa y WITH con DML', async () => {
    for (const sql of [
      'DELETE FROM products',
      'WITH d AS (DELETE FROM products RETURNING *) SELECT * FROM d',
      "WITH i AS (INSERT INTO products VALUES (99,'x','y',1,1) RETURNING *) SELECT * FROM i",
      "SELECT set_config('transaction_read_only','off',true)",
      'SELECT pg_sleep(5)',
    ]) {
      const r = await runReadOnly(db, sql);
      expect(r.ok, sql).toBe(false);
    }
    const n = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM products');
    expect(n.rows[0].n).toBe(6);
  });
  it('READ ONLY de PostgreSQL frena el DML aunque pase el filtro de texto', async () => {
    await db.exec('BEGIN READ ONLY');
    await expect(db.query('WITH d AS (DELETE FROM products RETURNING *) SELECT * FROM d')).rejects.toThrow(
      /read-only/i,
    );
    await db.exec('ROLLBACK');
  });
  it('recorta resultados enormes', async () => {
    const r = await runReadOnly(db, 'SELECT g FROM generate_series(1, 100000) AS g');
    expect(r.ok && r.truncated && r.rows.length).toBe(200);
  });
  it('precheck acepta palabras prohibidas dentro de textos', () => {
    expect(precheck("SELECT name FROM products WHERE name = 'delete me'")).toBeNull();
    expect(precheck('DROP TABLE products')).not.toBeNull();
  });
});

describe('validación con datos variados', () => {
  const reference = 'SELECT name FROM products WHERE stock = 0 ORDER BY name';
  const setups = validationDatasets(7).map((d) => ({ id: d.id, sql: datasetSql(d) }));
  it('acepta la solución correcta en todos los conjuntos', async () => {
    const { verdicts } = await validateAcross(db, setups, reference, reference);
    expect(verdicts.every((v) => v.ok)).toBe(true);
    expect(verdicts.length).toBe(5);
  });
  it('rechaza una respuesta hardcodeada a la tabla visible', async () => {
    const hardcoded = "SELECT name FROM products WHERE name IN ('Cable de datos','Mouse óptico') ORDER BY name";
    const { verdicts } = await validateAcross(db, setups, hardcoded, reference);
    expect(verdicts[0].ok).toBe(true);
    expect(verdicts.some((v) => !v.ok)).toBe(true);
  });
  it('los conjuntos generados varían y cubren casos límite', () => {
    const ds = validationDatasets(11);
    expect(new Set(ds.map((d) => d.products.length)).size).toBeGreaterThan(1);
    expect(ds[3].products.every((p) => p.stock > 0)).toBe(true);
    expect(ds[4].products.every((p) => p.stock === 0)).toBe(true);
    expect(makeDataset(5)).toEqual(makeDataset(5));
  });
});
