// Decide si una respuesta sirve y qué ventanas se encienden. Sin React; la base SQL y el dibujo de páginas se los pasa quien juega.
import { MiniReact } from './interp/react';
import { execute, type Machine } from './interp/run';
import type { CodeTask, GapTask, TermTask, TraceTask } from './types';

export type Light = { label: string; on: boolean; got: string; want: string };
export type Verdict = { ok: boolean; say: string; line?: number; lights: Light[] };
export const joined = (t: CodeTask, code: string) => [t.before, code, t.after].filter(Boolean).join('\n');
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s) || 'nada';
/** En pantalla se pregunta «¿se ve esto?»: se contesta con palabras. */
const YES: Record<string, string> = { true: 'sí', false: 'no' };
/** Los comentarios no cuentan como haber usado algo. */
const bare = (code: string) => code.replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
/** Lo que el reto pide usar o no usar, aunque el resultado ya sea correcto. */
export function rules(t: CodeTask, code: string): string | undefined {
  const text = bare(code);
  return (t.must?.find(([re]) => !re.test(text)) ?? t.ban?.find(([re]) => re.test(text)))?.[1];
}

export function judgeCode(t: CodeTask, code: string): Verdict {
  const kit = t.react && ((m: Machine) => void new MiniReact(m, t.react!.net));
  const offset = t.before ? t.before.split('\n').length : 0,
    mine = joined(t, code),
    ref = joined(t, t.ref);
  const runs = t.cases.map((c) => ({
    c,
    got: execute(t.lang, mine, c.call, c.input, t.host, kit),
    want: execute(t.lang, ref, c.call, c.input, t.host, kit),
  }));
  const lights = runs.map(({ c, got, want }): Light => ({
    label: c.label,
    on:
      !got.error && !want.error
        ? got.shown === want.shown
        : Boolean(got.error?.thrown && got.error.thrown === want.error?.thrown),
    got: short(got.error ? (got.error.thrown ?? '⚠') : got.shown),
    want: short(want.error?.thrown ?? want.shown),
  }));
  const broken = runs.find((r, i) => r.got.error && !lights[i].on)?.got.error,
    line = broken && broken.line > offset ? broken.line - offset : undefined;
  if (broken)
    return { ok: false, say: broken.message, line: line && line <= code.split('\n').length ? line : undefined, lights };
  if (t.react)
    for (const l of lights) {
      l.got = YES[l.got] ?? l.got;
      l.want = YES[l.want] ?? l.want;
    }
  const off = lights.filter((l) => !l.on);
  if (off.length)
    return {
      ok: false,
      say: `${off.length === lights.length ? 'Corre, pero todavía no da lo que hace falta.' : `Encendiste ${lights.length - off.length} de ${lights.length}.`} En «${off[0].label}» salió ${off[0].got} y se esperaba ${off[0].want}.`,
      lights,
    };
  const miss = rules(t, code);
  return miss ? { ok: false, say: miss, lights } : { ok: true, say: t.win, lights };
}

const squash = (s: string) =>
  s.trim().replace(/\s+/g, ' ').replace(/;$/, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
export const gapFits = (accept: (string | RegExp)[], v: string) =>
  accept.some((a) => (typeof a === 'string' ? squash(a) === squash(v) : a.test(squash(v))));
export function judgeGap(t: GapTask, values: string[]): Verdict {
  const lights = t.gaps.map((g, i): Light => ({
      label: `Hueco ${i + 1}`,
      on: gapFits(g, values[i] ?? ''),
      got: values[i] || 'vacío',
      want: '',
    })),
    off = lights.filter((l) => !l.on).length;
  return {
    ok: !off,
    say: !off
      ? t.win
      : off === lights.length
        ? 'Ninguno queda todavía. Mira el ejemplo de arriba.'
        : `Vas bien: ${off === 1 ? 'falta uno' : `faltan ${off}`}.`,
    lights,
  };
}
export const traceAnswers = (t: TraceTask): string[] => t.cases.map((c) => execute(t.lang, t.code, c.call).shown);
/** Los espacios y las comillas de más no cuentan: se pregunta qué da, no cómo se teclea. */
const plain = (s: string) =>
  squash(s)
    .replace(/^(["'])(.*)\1$/, '$2')
    .replace(/\s*([,[\]])\s*/g, '$1');
export function judgeTrace(t: TraceTask, values: string[]): Verdict {
  const want = traceAnswers(t),
    lights = t.cases.map((c, i): Light => {
      const typed = values[i]?.trim() ?? '';
      return { label: c.label, on: typed !== '' && plain(typed) === plain(want[i]), got: typed || 'vacío', want: '' };
    }),
    at = lights.findIndex((l) => !l.on);
  if (at < 0) return { ok: true, say: t.win, lights };
  const typed = plain(values[at] ?? ''),
    point = typed !== '' && Number(typed) === Number(want[at]);
  return {
    ok: false,
    say: point
      ? `En «${lights[at].label}» el número es ese, pero no lo escribe así. ¿Es entero o double?`
      : `En «${lights[at].label}» ${typed ? 'no sale eso' : 'falta tu respuesta'}. Sigue el código línea por línea, como si fueras la máquina.`,
    lights,
  };
}
export const termFits = (t: TermTask, step: number, typed: string) =>
  t.steps[step].accept.test(typed.trim().replace(/\s+/g, ' '));
/** Orden de partida: siempre revuelto y siempre el mismo para el mismo reto. */
export function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = n * 7919;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.every((v, i) => v === i) ? a.reverse() : a;
}
