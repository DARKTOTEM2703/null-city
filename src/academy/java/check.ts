// Segunda opinión: javac de verdad revisa lo que el intérprete del juego no aceptó. Lo esperado sale de la referencia, como siempre.
import { joined, rules, type Light, type Verdict } from '../judge';
import { execute } from '../interp/run';
import type { CodeTask } from '../types';
import { readOut, wrapJava } from './wrap';

export type RealResult = { ok: true; outs: string[] } | { ok: false; notes: { line: number; message: string }[] };
export type RealRun = (source: string, cases: number) => Promise<RealResult>;
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s) || 'nada';

/** «javac»: la primera queja del compilador, tal como la dice. */
export async function checkReal(t: CodeTask, code: string, run: RealRun): Promise<Verdict & { javac?: string }> {
  const want = t.cases.map((c) => execute('java', joined(t, t.ref), c.call, c.input));
  const { source, offset } = wrapJava(
    joined(t, code),
    t.cases.map((c, i) => ({ ...c, quiet: Boolean(c.call) && !want[i].error && want[i].value === undefined })),
  );
  const r = await run(source, t.cases.length);
  if (!r.ok) {
    const n = r.notes[0],
      own = n ? n.line - offset - (t.before ? t.before.split('\n').length : 0) : 0,
      line = own > 0 && own <= code.split('\n').length ? own : undefined;
    return {
      ok: false,
      say: 'Java no pudo compilarlo.',
      line,
      lights: [],
      javac: `${line ? `línea ${line}: ` : ''}${(n?.message ?? 'error')
        .replaceAll('ENTRADA_', 'System.in')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !/Ciudad_/.test(l))
        .join(' · ')}`,
    };
  }
  const lights = t.cases.map((c, i): Light => {
    const got = readOut(r.outs[i]),
      w = want[i];
    return {
      label: c.label,
      on: w.error ? Boolean(w.error.thrown) && got.thrown === w.error.thrown : !got.thrown && got.shown === w.shown,
      got: short(got.thrown ?? got.shown),
      want: short(w.error?.thrown ?? w.shown),
    };
  });
  const off = lights.find((l) => !l.on);
  if (off)
    return { ok: false, say: `Compila, pero en «${off.label}» salió ${off.got} y se esperaba ${off.want}.`, lights };
  const miss = rules(t, code);
  return miss ? { ok: false, say: miss, lights } : { ok: true, say: t.win, lights };
}

/** Lo que pasa al teclear algo que el programa no esperaba, dicho para quien empieza. */
export const checkErrors: Record<string, string> = {
  InputMismatchException: 'El programa esperaba un número y recibió otra cosa.',
  NoSuchElementException: 'El programa pidió otro dato y ya no había. ¿Falta una línea?',
  NumberFormatException: 'Ese texto no se puede convertir en número.',
};
/** Corre el programa con datos propios. Sin compilar no hay nada que mostrar. */
export async function runWith(
  t: CodeTask,
  code: string,
  input: string[],
  run: RealRun,
): Promise<{ text: string; bad?: boolean } | null> {
  const r = await run(wrapJava(joined(t, code), [{ input }]).source, 1);
  if (!r.ok) return null;
  const got = readOut(r.outs[0]),
    said = r.outs[0].split('\u0002')[0].trimEnd();
  return got.thrown
    ? {
        text: [said, checkErrors[got.thrown] ?? `Se lanzó ${got.thrown} y nadie la atrapó.`].filter(Boolean).join('\n'),
        bad: true,
      }
    : { text: said || 'El programa terminó sin escribir nada.' };
}
