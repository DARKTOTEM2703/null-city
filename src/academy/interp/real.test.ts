import { expect, it } from 'vitest';
import real from './real-results.json';
import { execute, type Outcome } from './run';

// Muchas formas de escribir lo mismo, con lo que contestaron javac 21 y Node 24. Protege a quien resuelve bien de otra manera.
// Al ampliar el intérprete: agregar aquí el caso con el resultado del lenguaje de verdad, nunca con el del juego.
it.each(real as ['java' | 'js', string, string, string, string][])('%s · %s', (lang, _name, src, call, want) => {
  const r: Outcome = execute(lang, src, call);
  expect(r.error?.message ?? r.shown).toBe(want);
});
