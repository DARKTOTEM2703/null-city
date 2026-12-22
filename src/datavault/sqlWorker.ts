/// <reference lib="webworker" />
// Worker aislado: PGlite en memoria, sin red, sin acceso al DOM ni a localStorage.
import type { PGlite } from '@electric-sql/pglite';
import { runReadOnly, validateAcross } from './sandbox';

let db: PGlite | null = null;
const boot = async () => {
  if (db) return db;
  const { PGlite: Engine } = await import('@electric-sql/pglite');
  const engine = new Engine();
  await engine.waitReady; // el arranque inicial no cuenta contra el límite de cada consulta
  db = engine;
  return db;
};

type Req =
  | { id: number; type: 'init' }
  | { id: number; type: 'run'; setup: string; sql: string }
  | { id: number; type: 'validate'; setups: { id: string; sql: string }[]; student: string; reference: string };

self.onmessage = async (ev: MessageEvent<Req>) => {
  const req = ev.data;
  try {
    const engine = await boot();
    if (req.type === 'init') return self.postMessage({ id: req.id, ok: true });
    if (req.type === 'run') {
      await engine.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
      await engine.exec(req.setup);
      return self.postMessage({ id: req.id, ok: true, result: await runReadOnly(engine, req.sql) });
    }
    const out = await validateAcross(engine, req.setups, req.student, req.reference);
    self.postMessage({ id: req.id, ok: true, result: out });
  } catch (e) {
    self.postMessage({ id: req.id, ok: false, error: String(e) });
  }
};
