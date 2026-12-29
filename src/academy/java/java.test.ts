import { beforeAll, describe, expect, it } from 'vitest';
import type { CodeTask } from '../types';
import { checkReal, runWith, type RealRun } from './check';
import { openJava } from './testkit';
import { pieces, wrapJava } from './wrap';

let run: RealRun;
beforeAll(async () => {
  run = await openJava();
}, 60000);
const small = (more: Partial<CodeTask>): CodeTask => ({
  k: 'code',
  lang: 'java',
  task: '',
  start: '',
  ref: '',
  cases: [],
  win: 'sí',
  ...more,
});

describe('javac real', () => {
  it('acepta Java que el intérprete no conoce', async () => {
    const t = small({ ref: 'int f(int n) { return n * 2; }', cases: [{ label: 'a', call: 'f(4)' }] });
    expect(
      await checkReal(
        t,
        'import java.util.concurrent.atomic.AtomicInteger;\npublic static int f(int n) {\n  AtomicInteger x = new AtomicInteger();\n  fuera: for (;;) { x.addAndGet(2); if (x.get() >= n * 2) break fuera; }\n  return x.get();\n}',
        run,
      ),
    ).toMatchObject({ ok: true });
  }, 30000);
  it('rechaza lo que está mal y dice la línea de quien escribe', async () => {
    const t = small({
      before: '// dado\nint base = 2;',
      ref: 'int f(int n) { return n * base; }',
      cases: [{ label: 'a', call: 'f(4)' }],
    });
    expect(await checkReal(t, 'int f(int n) { return n + base; }', run)).toMatchObject({
      ok: false,
      lights: [{ on: false, got: '6', want: '8' }],
    });
    expect(await checkReal(t, 'int f(int n) {\n  return n * base\n}', run)).toMatchObject({
      ok: false,
      line: 2,
      javac: expect.stringContaining("';' expected"),
    });
    expect(await checkReal(t, 'int f(int n) {\n  String s = n;\n  return 8;\n}', run)).toMatchObject({
      ok: false,
      line: 2,
    });
    expect(await checkReal({ ...t, must: [[/for/, 'Usa for.']] }, t.ref, run)).toMatchObject({
      ok: false,
      say: 'Usa for.',
    });
  }, 30000);
  it('el Scanner propio lee acentos, números y avisa como el de Java', async () => {
    const ref =
      'Scanner t = new Scanner(System.in);\nString n = t.nextLine();\nint k = t.nextInt();\ndouble d = t.nextDouble();\nSystem.out.println(n + "|" + k + "|" + d);';
    const t = small({ ref, cases: [{ label: 'a', input: ['Tía Ñandú', '7', '2.5'] }] });
    expect(await checkReal(t, `import java.util.Scanner;\n${ref}`, run)).toMatchObject({ ok: true });
    const reader =
      'BufferedReader t = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));\nString n = t.readLine();\nint k = Integer.parseInt(t.readLine());\ndouble d = Double.parseDouble(t.readLine());\nSystem.out.println(n + "|" + k + "|" + d);';
    expect(await checkReal(t, reader, run)).toMatchObject({ ok: true });
    expect(await runWith(t, ref, ['Ana', '3', '1.5'], run)).toEqual({ text: 'Ana|3|1.5' });
    expect(await runWith(t, ref, ['Ana', 'tres'], run)).toMatchObject({
      bad: true,
      text: expect.stringContaining('esperaba un número'),
    });
    const r = await run(
      wrapJava('Scanner t = new Scanner(System.in);\nint k = t.nextInt();', [{ input: ['hola'] }]).source,
      1,
    );
    expect(r).toMatchObject({ ok: true, outs: ['\u0002InputMismatchException'] });
  }, 30000);
});
it('separa métodos, clases, variables y código suelto', () => {
  const kinds = (s: string) =>
    pieces(s)
      .map((p) => p.kind)
      .join();
  expect(
    kinds(
      'import java.util.List;\nint x = 1;\n// {\nMap<String, List<Integer>> m = new HashMap<>();\nstatic <T> T f(T a) { return a; }\nrecord P(int a) { }\nif (x > 0) { x++; } else { x--; }\nreturn x;\nf("}");',
    ),
  ).toBe('import,let,let,func,class,code,code,code');
  expect(kinds('int[] a = {1, 2};\ndo { x++; } while (x < 3);\ntry { f(); } catch (Exception e) { g(); }')).toBe(
    'let,code,code',
  );
});
