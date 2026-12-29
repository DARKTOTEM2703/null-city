// @ts-expect-error las pruebas corren en Node; el juego no carga sus tipos
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DISTRICTS } from '../levels';
import type { CodeTask } from '../types';
import { checkReal, type RealRun } from './check';

// Java de verdad (javac en WebAssembly), los mismos archivos que usa el sitio.
const dir = new URL('../../../public/java/v1/', import.meta.url),
  bytes = (f: string) => new Int8Array(readFileSync(new URL(f, dir)));
export async function openJava(): Promise<RealRun> {
  const [{ load }, { engine }] = await Promise.all([
    import(/* @vite-ignore */ new URL('runtime.js', dir).href),
    import(/* @vite-ignore */ new URL('engine.js', dir).href),
  ]);
  return engine(load, bytes('compiler.wasm'), bytes('compile-classlib-teavm.bin'), bytes('runtime-classlib-teavm.bin'));
}
const tasks = DISTRICTS.flatMap((d) =>
  d.levels.flatMap((l) =>
    l.tasks.flatMap((t, i) =>
      t.k === 'code' && t.lang === 'java' ? [[`${l.id}#${i + 1}`, t] as [string, CodeTask]] : [],
    ),
  ),
);
/** Todos los retos de Java, en dos archivos para que corran a la vez. */
export function references(half: 0 | 1) {
  let run: Promise<RealRun>;
  it.each(tasks.filter((_, i) => i % 2 === half))(
    '%s: la referencia da lo mismo con javac',
    async (_id, t) => {
      expect(await checkReal(t, t.ref, await (run ??= openJava()))).toMatchObject({ ok: true, say: t.win });
    },
    60000,
  );
}
