// Núcleo del sandbox SQL: solo lectura y con límites. Se ejecuta dentro de un Worker.
import { compareRows, type Row } from '../labs/sqlChallenges';

export const LIMITS = { maxSqlChars: 2000, maxRows: 200, maxCells: 4000 } as const;

type Queryable = {
  query<T = Row>(sql: string): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
};

const READ_START = /^\s*(select|with|values|table)\b/i;
// Capas defensivas; la garantía real es BEGIN READ ONLY de PostgreSQL.
const FORBIDDEN =
  /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|vacuum|set_config|pg_read_file|pg_ls_dir|lo_import|lo_export|dblink|pg_sleep|pg_terminate_backend)\b/i;

export type RunResult = { ok: true; rows: Row[]; truncated: boolean } | { ok: false; error: string };

export function precheck(sql: string): string | null {
  if (!sql.trim()) return 'Escribe una consulta.';
  if (sql.length > LIMITS.maxSqlChars) return `La consulta supera ${LIMITS.maxSqlChars} caracteres.`;
  if (!READ_START.test(sql)) return 'Solo se permiten consultas de lectura (SELECT o WITH).';
  const withoutStrings = sql.replace(/'(?:[^']|'')*'/g, "''");
  if (FORBIDDEN.test(withoutStrings)) return 'Esa instrucción no está permitida en modo de solo lectura.';
  return null;
}

const plain = (rows: Row[]): Row[] =>
  JSON.parse(JSON.stringify(rows, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));

/** Ejecuta una consulta dentro de una transacción READ ONLY que siempre se revierte. */
export async function runReadOnly(db: Queryable, sql: string): Promise<RunResult> {
  const blocked = precheck(sql);
  if (blocked) return { ok: false, error: blocked };
  await db.exec('BEGIN READ ONLY');
  try {
    const res = await db.query<Row>(sql.replace(/;\s*$/, ''));
    let rows = plain(res.rows);
    let truncated = false;
    const cols = rows[0] ? Object.keys(rows[0]).length : 1;
    const cap = Math.min(LIMITS.maxRows, Math.floor(LIMITS.maxCells / cols));
    if (rows.length > cap) {
      rows = rows.slice(0, cap);
      truncated = true;
    }
    return { ok: true, rows, truncated };
  } catch (e) {
    return { ok: false, error: String(e).replace(/^error:\s*/i, '') };
  } finally {
    await db.exec('ROLLBACK').catch(() => undefined);
  }
}

export type DatasetVerdict = { dataset: string; ok: boolean; message: string };

/** Compara al estudiante con la referencia sobre cada conjunto de datos. */
export async function validateAcross(
  db: Queryable,
  setups: { id: string; sql: string }[],
  student: string,
  reference: string,
): Promise<{ verdicts: DatasetVerdict[]; visible: RunResult }> {
  const verdicts: DatasetVerdict[] = [];
  let visible: RunResult = { ok: false, error: 'Sin ejecutar.' };
  for (const [i, setup] of setups.entries()) {
    await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
    await db.exec(setup.sql);
    const got = await runReadOnly(db, student);
    if (i === 0) visible = got;
    if (!got.ok) {
      verdicts.push({ dataset: setup.id, ok: false, message: got.error });
      continue;
    }
    const want = await runReadOnly(db, reference);
    if (!want.ok) throw new Error(`La referencia falló en ${setup.id}: ${want.error}`);
    const v = compareRows(got.rows, want.rows);
    verdicts.push({ dataset: setup.id, ok: v.ok, message: v.message });
  }
  return { verdicts, visible };
}
