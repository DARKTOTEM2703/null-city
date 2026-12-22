import { describe, expect, it } from 'vitest';
import { compareRows, isReadOnlyQuery, sqlChallenges } from './sqlChallenges';

describe('retos SQL', () => {
  it('acepta el mismo resultado aunque cambien los alias', () => {
    expect(compareRows([{ n: 'a', c: 3n }], [{ name: 'a', total: 3 }]).ok).toBe(true);
  });
  it('detecta filas, columnas y orden incorrectos', () => {
    expect(compareRows([{ a: 1 }], [{ a: 1 }, { a: 2 }]).ok).toBe(false);
    expect(compareRows([{ a: 1, b: 2 }], [{ a: 1 }]).ok).toBe(false);
    expect(compareRows([{ a: 2 }, { a: 1 }], [{ a: 1 }, { a: 2 }]).ok).toBe(false);
  });
  it('solo admite lectura', () => {
    expect(isReadOnlyQuery('  select 1')).toBe(true);
    expect(isReadOnlyQuery('WITH x AS (SELECT 1) SELECT * FROM x')).toBe(true);
    expect(isReadOnlyQuery('DROP TABLE products')).toBe(false);
  });
  it('los retos tienen ids únicos y pistas', () => {
    expect(new Set(sqlChallenges.map((c) => c.id)).size).toBe(sqlChallenges.length);
    for (const c of sqlChallenges) expect(c.hints.length).toBeGreaterThan(0);
  });
});
