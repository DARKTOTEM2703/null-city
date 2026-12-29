// Los retos piden solo la parte que importa; javac necesita una clase entera. Aquí se arma, sin depender del intérprete del juego.
export type Piece = { kind: 'func' | 'class' | 'let' | 'import' | 'code'; from: number; to: number };

/** Salta textos y comentarios; devuelve dónde sigue el código. */
function skip(s: string, i: number): number {
  if (s.startsWith('//', i)) {
    const e = s.indexOf('\n', i);
    return e < 0 ? s.length : e;
  }
  if (s.startsWith('/*', i)) {
    const e = s.indexOf('*/', i + 2);
    return e < 0 ? s.length : e + 2;
  }
  if (s.startsWith('"""', i)) {
    const e = s.indexOf('"""', i + 3);
    return e < 0 ? s.length : e + 3;
  }
  if (s[i] === '"' || s[i] === "'") {
    let j = i + 1;
    while (j < s.length && s[j] !== s[i] && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1;
    return j + 1;
  }
  return i;
}
const MOD = String.raw`(?:(?:public|private|protected|static|final|abstract|sealed|non-sealed|synchronized|strictfp|@\w+)\s+)*`;
const TYPE = String.raw`(?!(?:return|new|throw|else|yield|assert|case|do|try)\b)[A-Za-z_$][\w$.]*(?:\s*<[^;={}()]*>)?(?:\s*\[\s*\])*`;
const CLASS = new RegExp(`^${MOD}(?:class|interface|enum|record)\\s+\\w`),
  FUNC = new RegExp(`^${MOD}(?:<[^;={}()]*>\\s*)?${TYPE}\\s+[A-Za-z_$][\\w$]*\\s*\\(`),
  LET = new RegExp(`^(?:final\\s+)?${TYPE}\\s+[A-Za-z_$][\\w$]*\\s*(?:=(?!=)|;|,|\\[)`);

/** Parte el código en trozos sueltos: métodos, clases, variables y lo demás. */
export function pieces(s: string): Piece[] {
  const out: Piece[] = [];
  let deep = 0,
    from = -1;
  const close = (to: number) => {
    const t = s.slice(from, to);
    out.push({
      from,
      to,
      kind: /^import\s/.test(t)
        ? 'import'
        : CLASS.test(t)
          ? 'class'
          : FUNC.test(t)
            ? 'func'
            : LET.test(t)
              ? 'let'
              : 'code',
    });
    from = -1;
  };
  for (let i = 0; i < s.length; i++) {
    const j = skip(s, i);
    if (j !== i) {
      if (from < 0 && s[i] !== '/') from = i;
      i = j - 1;
      continue;
    }
    if (from < 0) {
      if (/\s/.test(s[i])) continue;
      from = i;
    }
    if ('({['.includes(s[i])) deep++;
    else if (')}]'.includes(s[i])) {
      deep--;
      if (s[i] === '}' && deep === 0 && !/^\s*(?:[;.,)]|(?:else|catch|finally|while)\b)/.test(s.slice(i + 1)))
        close(i + 1);
    } else if (s[i] === ';' && deep === 0 && !/^\s*else\b/.test(s.slice(i + 1))) close(i + 1);
  }
  if (from >= 0) close(s.length);
  return out;
}

/** La librería no trae Scanner: este lee lo que el reto «teclea», con los mismos nombres que el de Java. */
const SCANNER =
  `static class InputMismatchException extends NoSuchElementException { InputMismatchException(String m) { super(m); } }
static class Scanner { private final String s; private int p = 0;
Scanner(InputStream in) throws IOException { Reader r = new InputStreamReader(in, "UTF-8"); StringBuilder b = new StringBuilder(); int c; while ((c = r.read()) >= 0) b.append((char) c); s = b.toString(); }
Scanner(String t) { s = t; }
private int at() { int q = p; while (q < s.length() && s.charAt(q) <= 32) q++; return q; }
private String peek() { int b = at(), e = b; while (e < s.length() && s.charAt(e) > 32) e++; return s.substring(b, e); }
boolean hasNextLine() { return p < s.length(); } boolean hasNext() { return at() < s.length(); }
boolean hasNextInt() { try { Integer.parseInt(peek()); return true; } catch (NumberFormatException e) { return false; } }
boolean hasNextDouble() { try { Double.parseDouble(peek()); return true; } catch (NumberFormatException e) { return false; } }
String nextLine() { if (p >= s.length()) throw new NoSuchElementException("No line found"); int e = s.indexOf(10, p); if (e < 0) e = s.length(); String r = s.substring(p, e); p = e + 1; return r; }
String next() { String t = peek(); if (t.isEmpty()) throw new NoSuchElementException(); p = at() + t.length(); return t; }
int nextInt() { if (hasNext() && !hasNextInt()) throw new InputMismatchException(peek()); return Integer.parseInt(next()); }
long nextLong() { if (hasNext() && !hasNextDouble()) throw new InputMismatchException(peek()); return Long.parseLong(next()); }
double nextDouble() { if (hasNext() && !hasNextDouble()) throw new InputMismatchException(peek()); return Double.parseDouble(next()); }
boolean nextBoolean() { return Boolean.parseBoolean(next()); } void close() { } }`.replace(/\n/g, ' ');
const SHOW =
  'static String mostrar_(Object o) { if (o instanceof int[] a) return Arrays.toString(a); if (o instanceof double[] a) return Arrays.toString(a); if (o instanceof boolean[] a) return Arrays.toString(a); if (o instanceof char[] a) return Arrays.toString(a); if (o instanceof long[] a) return Arrays.toString(a); if (o instanceof Object[] a) return Arrays.toString(a); return String.valueOf(o); }';

export type JavaCase = {
  call?: string;
  input?: string[];
  /** La llamada no devuelve nada: cuenta lo que imprime. */ quiet?: boolean;
};
/** Una clase que corre el caso que se le pida. «offset»: cuántas líneas hay antes del código de quien juega. */
export function wrapJava(code: string, cases: JavaCase[]): { source: string; offset: number } {
  const src = code.replace(/\bSystem\s*\.\s*in\b/g, 'ENTRADA_'),
    parts = pieces(src),
    imports: string[] = [];
  const apart = parts.some((p) => p.kind === 'func' || /\bsealed\b/.test(src.slice(p.from, p.to)));
  let body = '',
    last = 0;
  for (const p of parts) {
    let t = src.slice(p.from, p.to);
    body += src.slice(last, p.from);
    last = p.to;
    if (p.kind === 'import') {
      if (!/\bjava\s*\.\s*util\s*\.\s*(?:Scanner|InputMismatchException)\b/.test(t))
        imports.push(t.replace(/\s+/g, ' '));
      t = t.replace(/[^\n]/g, '');
    } else if (apart && p.kind === 'code') t = `{${t}}`;
    else if (!apart && p.kind === 'class') t = t.replace(/^(?:(?:public|private|protected|static)\s+)+/, '');
    body += t;
  }
  body += src.slice(last);
  const pick = `switch (caso_) { ${cases.map((c, i) => `case ${i}: { ${!c.call ? '' : c.quiet ? `${c.call};` : `System.out.print("\\u0001" + mostrar_(${c.call}));`} break; }`).join(' ')} }`;
  const feed = cases
    .map(
      (c, i) =>
        `case ${i}: ENTRADA_ = new ByteArrayInputStream(${JSON.stringify((c.input ?? []).map((l) => `${l}\n`).join(''))}.getBytes("UTF-8")); break;`,
    )
    .join(' ');
  const head = `${imports.join(' ')} import java.util.*; import java.util.function.*; import java.util.stream.*; import java.time.*; import java.io.*; public class Ciudad_ { static InputStream ENTRADA_; ${SCANNER} ${SHOW} Ciudad_() throws Exception { }\npublic static void main(String[] a) { int caso = Integer.parseInt(a[0]); try { switch (caso) { ${feed} } new Ciudad_().correr_(caso); } catch (Throwable e) { System.out.print("\\u0002" + e.getClass().getSimpleName()); } }\n`;
  const before = apart ? head : `${head}void correr_(int caso_) throws Exception {\n`;
  return {
    source: `${before}${body}\n${apart ? `void correr_(int caso_) throws Exception { ${pick} }` : `${pick} }`}\n}`,
    offset: before.split('\n').length - 1,
  };
}
/** Lo que salió de un caso: un valor, lo impreso o una excepción. */
export function readOut(out: string): { shown: string; thrown?: string } {
  const e = out.lastIndexOf('\u0002'),
    v = out.lastIndexOf('\u0001');
  return e >= 0 ? { shown: '', thrown: out.slice(e + 1) } : { shown: v >= 0 ? out.slice(v + 1) : out.trimEnd() };
}
