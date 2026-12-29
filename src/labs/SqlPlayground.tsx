import { useEffect, useRef, useState } from 'react';
import type { PGlite as PGliteInstance } from '@electric-sql/pglite';
import './lab.css';
import { CodeSymbolBar } from '../components/CodeSymbolBar';
import { compareRows, isReadOnlyQuery, sqlChallenges, sqlSeed, type Row, type Verdict } from './sqlChallenges';

const FREE = 'free';
const storageKey = (playerId: string) => `nullcity:sql-practice:${playerId}`;
const loadSolved = (playerId: string): string[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(playerId)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

const show = (rows: Row[]) =>
  JSON.stringify(rows, (_k, v) => (typeof v === 'bigint' ? Number(v) : v), 2) || 'Consulta ejecutada.';

export function SqlPlayground({ playerId }: { playerId: string }) {
  const db = useRef<PGliteInstance | null>(null);
  const [mode, setMode] = useState<string>(sqlChallenges[0].id);
  const [sql, setSql] = useState('');
  const [result, setResult] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [solved, setSolved] = useState<string[]>(() => loadSolved(playerId));
  const [busy, setBusy] = useState(true);
  const challenge = sqlChallenges.find((c) => c.id === mode);

  const boot = async () => {
    const { PGlite } = await import('@electric-sql/pglite');
    const engine = new PGlite();
    await engine.exec(sqlSeed);
    return engine;
  };

  useEffect(() => {
    let alive = true;
    void boot().then(async (engine) => {
      if (alive) {
        db.current = engine;
        setBusy(false);
      } else await engine.close();
    });
    return () => {
      alive = false;
      void db.current?.close();
    };
  }, []);

  useEffect(() => setSolved(loadSolved(playerId)), [playerId]);

  const pick = (id: string) => {
    setMode(id);
    setSql(id === FREE ? 'SELECT name, stock FROM products WHERE stock > 0 ORDER BY stock DESC;' : '');
    setResult('');
    setVerdict(null);
    setHintsShown(0);
  };

  const run = async () => {
    if (!db.current) return;
    setBusy(true);
    setVerdict(null);
    try {
      const res = await db.current.query<Row>(sql);
      setResult(show(res.rows));
    } catch (e) {
      setResult(`Error SQL: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  // Ejecuta la consulta del estudiante dentro de una transacción que siempre se revierte.
  const check = async () => {
    if (!db.current || !challenge) return;
    if (!isReadOnlyQuery(sql)) {
      setVerdict({ ok: false, message: 'En este reto solo se permiten consultas SELECT.' });
      return;
    }
    setBusy(true);
    try {
      const expected = (await db.current.query<Row>(challenge.reference)).rows;
      await db.current.exec('BEGIN');
      let actual: Row[];
      try {
        actual = (await db.current.query<Row>(sql)).rows;
      } finally {
        await db.current.exec('ROLLBACK');
      }
      setResult(show(actual));
      const v = compareRows(actual, expected);
      setVerdict(v);
      if (v.ok && !solved.includes(challenge.id)) {
        const next = [...solved, challenge.id];
        setSolved(next);
        localStorage.setItem(storageKey(playerId), JSON.stringify(next));
      }
    } catch (e) {
      setVerdict({ ok: false, message: `Error SQL: ${String(e).replace(/^error:\s*/i, '')}` });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    await db.current?.close();
    db.current = await boot();
    setResult('Base ficticia reiniciada.');
    setVerdict(null);
    setBusy(false);
  };

  return (
    <section className="sql-lab">
      <div>
        <span className="lesson-label">// SQL LOCAL · {playerId}</span>
        <h3>Data Vault: retos con datos ficticios</h3>
        <p>
          Base aislada en este navegador; no toca el servidor ni datos reales. Práctica sin nota: no cuenta como dominio
          ni da monedas. Resueltos: {solved.length}/{sqlChallenges.length}.
        </p>
      </div>
      <div className="sql-tabs" role="tablist">
        {sqlChallenges.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={mode === c.id}
            className={solved.includes(c.id) ? 'done' : ''}
            onClick={() => pick(c.id)}
          >
            {solved.includes(c.id) ? '✓ ' : ''}
            {c.title}
          </button>
        ))}
        <button role="tab" aria-selected={mode === FREE} onClick={() => pick(FREE)}>
          Modo libre
        </button>
      </div>
      {challenge && (
        <div className="sql-brief">
          <p>
            <em>{challenge.story}</em>
          </p>
          <p>
            <b>Tu tarea:</b> {challenge.task}
          </p>
          <p>
            Tablas: products(id, name, category, stock, price_cents) · orders(id, product_id, quantity, customer,
            status)
          </p>
          {hintsShown > 0 && (
            <ul>
              {challenge.hints.slice(0, hintsShown).map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <CodeSymbolBar aria-label="Consulta SQL educativa" spellCheck={false} value={sql} onChange={setSql} />
      <div className="sql-actions">
        <button onClick={run} disabled={busy}>
          ▶ EJECUTAR CONSULTA
        </button>
        {challenge && (
          <button onClick={check} disabled={busy || !sql.trim()}>
            ✔ COMPROBAR
          </button>
        )}
        {challenge && hintsShown < challenge.hints.length && (
          <button onClick={() => setHintsShown(hintsShown + 1)}>💡 PISTA</button>
        )}
        <button onClick={reset} disabled={busy}>
          ↻ REINICIAR BASE
        </button>
      </div>
      {verdict && (
        <p className={verdict.ok ? 'sql-verdict ok' : 'sql-verdict bad'} role="status">
          {verdict.message}
        </p>
      )}
      <pre className="sql-output">
        {busy ? 'Procesando en PostgreSQL local…' : result || 'El resultado aparecerá aquí.'}
      </pre>
    </section>
  );
}
