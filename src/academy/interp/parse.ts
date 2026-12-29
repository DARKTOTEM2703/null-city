// Lector de un Java y un JavaScript pequeños, para los retos de los distritos. No usa eval ni compila Java real:
// convierte el texto en un árbol que run.ts recorre con límites. Los errores hablan de la línea y de qué falta.
import { jsx } from './jsx';

export type Lang = 'java' | 'js';
/** { a, b: otro, c = 1, ...resto } o [a, b]. */
export type Pattern = {
  arr: boolean;
  items: { key: string; name: string; def?: Node; rest?: boolean; /** Otro patrón adentro. */ pat?: Pattern }[];
};
export class CodeError extends Error {
  constructor(
    message: string,
    public line = 0,
  ) {
    super(message);
  }
}
type Tok = {
  t: 'id' | 'num' | 'str' | 'chr' | 'tpl' | 're' | 'op' | 'end';
  v: string;
  n?: number;
  flags?: string;
  dbl?: boolean;
  line: number;
  end: number;
};
export type TypeRef = { name: string; dims: number; args: TypeRef[] };
export type Param = {
  name: string;
  type?: TypeRef;
  init?: Node;
  pat?: Pattern;
  /** «int... n» o «...n»: junta los que sobren. */ more?: boolean;
};
export type Method = {
  name: string;
  params: Param[];
  body: Node | null;
  type?: TypeRef;
  mods: Set<string>;
  line: number;
};
export type ClassNode = {
  k: 'class';
  name: string;
  kind: 'class' | 'interface' | 'record' | 'enum';
  ext?: string;
  impl: string[];
  mods: Set<string>;
  fields: { name: string; type?: TypeRef; init?: Node; mods: Set<string>; line: number }[];
  methods: Method[];
  comps?: Param[];
  values?: string[];
  line: number;
};
// Un nodo suelto es más corto que una unión de cuarenta tipos; run.ts es su único lector.
export type Node = { k: string; line: number; [key: string]: any };

const OPS = [
  '>>>=',
  '...',
  '===',
  '!==',
  '**=',
  '<<=',
  '>>=',
  '??=',
  '&=',
  '|=',
  '^=',
  '<<',
  '->',
  '=>',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '??',
  '?.',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '::',
  '**',
  '{',
  '}',
  '(',
  ')',
  '[',
  ']',
  ';',
  ',',
  '.',
  '=',
  '<',
  '>',
  '!',
  '?',
  ':',
  '+',
  '-',
  '*',
  '/',
  '%',
  '@',
  '&',
  '|',
  '^',
  '~',
];
const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0' };

/** Posición de la } que cierra, empezando justo después de su {. Se salta textos y plantillas, que pueden traer otras llaves. */
export function closing(s: string, i: number): number {
  for (let d = 1; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") {
      for (i++; i < s.length && s[i] !== c; i++) if (s[i] === '\\') i++;
    } else if (c === '`') i = tick(s, i + 1);
    else if (c === '{') d++;
    else if (c === '}' && !--d) return i;
  }
  return s.length;
}
/** Posición de la ` que cierra una plantilla. */
export function tick(s: string, i: number): number {
  for (; i < s.length && s[i] !== '`'; i++) {
    if (s[i] === '\\') i++;
    else if (s.startsWith('${', i)) i = closing(s, i + 2);
  }
  return i;
}

export function lex(src: string, lang: Lang): Tok[] {
  const out: Tok[] = [];
  let i = 0,
    line = 1;
  const push = (t: Tok['t'], v: string, more: Partial<Tok> = {}) => out.push({ t, v, line, end: i, ...more });
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (src.startsWith('/*', i)) {
      const e = src.indexOf('*/', i + 2);
      if (e < 0) throw new CodeError('Un comentario /* se quedó sin cerrar con */.', line);
      line += src.slice(i, e).split('\n').length - 1;
      i = e + 2;
      continue;
    }
    if (/[\p{L}_$]/u.test(c) || (c === '#' && lang === 'js')) {
      let j = i + 1;
      while (j < src.length && /[\p{L}\p{N}_$]/u.test(src[j])) j++;
      const v = src.slice(i, j);
      i = j;
      push('id', v);
      continue;
    }
    if (/\d/.test(c)) {
      const m = /^(\d[\d_]*)(\.\d+)?([eE][+-]?\d+)?([LlDdFf])?/.exec(src.slice(i))!;
      i += m[0].length;
      push('num', m[0], {
        n: Number((m[1] + (m[2] ?? '') + (m[3] ?? '')).replace(/_/g, '')),
        dbl: Boolean(m[2] || m[3] || /[dDfF]/.test(m[4] ?? '')),
      });
      continue;
    }
    if (lang === 'java' && src.startsWith('"""', i)) {
      // bloque de texto: la sangría común no cuenta
      const open = src.indexOf('\n', i),
        e = src.indexOf('"""', i + 3);
      if (open < 0 || e < 0 || open > e)
        throw new CodeError('Un bloque de texto empieza con """ y un salto de línea, y termina con """.', line);
      const rows = src.slice(open + 1, e).split('\n'),
        pad = Math.min(
          ...rows.filter((r, k) => r.trim() || k === rows.length - 1).map((r) => /^ */.exec(r)![0].length),
        ),
        at = line;
      line += src.slice(i, e).split('\n').length - 1;
      i = e + 3;
      out.push({
        t: 'str',
        v: rows
          .map((r) => r.slice(pad).trimEnd())
          .join('\n')
          .replace(/\\n/g, '\n'),
        line: at,
        end: i,
      });
      continue;
    }
    if (c === '/' && lang === 'js') {
      // una expresión regular solo puede ir donde empezaría un valor
      const last = out[out.length - 1],
        value =
          last &&
          (['num', 'str', 'tpl', 're'].includes(last.t) ||
            (last.t === 'id' && !['return', 'typeof', 'in', 'of', 'case'].includes(last.v)) ||
            [')', ']', '}'].includes(last.v)),
        m = value ? null : /^\/((?:[^\\/[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\/([a-z]*)/.exec(src.slice(i));
      if (m) {
        i += m[0].length;
        push('re', m[1]);
        out[out.length - 1].flags = m[2];
        continue;
      }
    }
    if (c === '"' || c === "'" || (c === '`' && lang === 'js')) {
      let j = i + 1,
        v = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\n' && c !== '`') break;
        if (c === '`' && src.startsWith('${', j)) {
          const e = closing(src, j + 2);
          if (e >= src.length) throw new CodeError('A un ${ le falta su llave de cierre.', line);
          v += src.slice(j, e + 1);
          j = e + 1;
          continue;
        }
        if (src[j] === '\\') {
          v += ESC[src[j + 1]] ?? src[j + 1];
          j += 2;
        } else v += src[j++];
      }
      if (src[j] !== c) throw new CodeError(`Un texto se quedó sin cerrar. Le falta ${c} al final.`, line);
      const at = line;
      if (c === '`') line += v.split('\n').length - 1;
      i = j + 1;
      if (c === "'" && lang === 'java' && v.length !== 1)
        throw new CodeError('Las comillas simples son para una sola letra. Para un texto usa comillas dobles.', line);
      out.push({ t: c === '`' ? 'tpl' : c === "'" && lang === 'java' ? 'chr' : 'str', v, line: at, end: i });
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new CodeError(`No entiendo el símbolo «${c}».`, line);
    i += op.length;
    push('op', op);
  }
  push('end', '');
  return out;
}

const MODS = new Set([
  'public',
  'private',
  'protected',
  'static',
  'final',
  'abstract',
  'default',
  'sealed',
  'readonly',
  'export',
  'synchronized',
]);
const PREC: Record<string, number> = {
  '??': 1,
  '||': 2,
  '&&': 3,
  '|': 3.3,
  '^': 3.5,
  '&': 3.7,
  '==': 5,
  '!=': 5,
  '===': 5,
  '!==': 5,
  '<': 6,
  '>': 6,
  '<=': 6,
  '>=': 6,
  instanceof: 6,
  in: 6,
  '<<': 7,
  '>>': 7,
  '>>>': 7,
  '+': 8,
  '-': 8,
  '*': 9,
  '/': 9,
  '%': 9,
  '**': 10,
};
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '??=', '&=', '|=', '^=', '<<=', '>>=']);
export const PRIMS = new Set(['int', 'long', 'double', 'float', 'boolean', 'char', 'byte', 'short', 'void']);

export function parse(src: string, lang: Lang, single = false): Node[] {
  const T = lex(lang === 'js' ? jsx(src) : src, lang);
  let p = 0;
  const java = lang === 'java';
  const cur = () => T[p],
    is = (v: string) => T[p].v === v && (T[p].t === 'op' || T[p].t === 'id'),
    at = (n: number) => T[p + n] ?? T[T.length - 1];
  const prevLine = () => T[Math.max(0, p - 1)].line;
  const fail = (m: string, line = cur().line): never => {
    throw new CodeError(m, line);
  };
  const show = () => (cur().t === 'end' ? 'el final del código' : `«${cur().v}»`);
  const eat = (v: string) => (is(v) ? (p++, true) : false);
  const need = (v: string, why = '') => {
    if (!eat(v)) {
      const line = v === ';' || v === ')' ? prevLine() : cur().line;
      fail(
        v === ';'
          ? 'Falta un punto y coma (;) al final de esta línea.'
          : `Falta «${v}»${why ? ` ${why}` : ` antes de ${show()}`}.`,
        line,
      );
    }
  };
  const ident = (what = 'un nombre') => {
    if (cur().t !== 'id') fail(`Esperaba ${what} y encontré ${show()}.`);
    return T[p++].v;
  };
  const end = () => {
    if (java) need(';');
    else if (!eat(';') && !is('}') && cur().t !== 'end' && cur().line === prevLine())
      fail(`No esperaba ${show()} aquí.`);
  };
  const attempt = <R>(f: () => R | null): R | null => {
    const save = p;
    try {
      const r = f();
      if (r !== null) return r;
    } catch (e) {
      if (!(e instanceof CodeError)) throw e;
    }
    p = save;
    return null;
  };

  function type(): TypeRef | null {
    if (cur().t !== 'id' || (!PRIMS.has(cur().v) && !/^[\p{Lu}]/u.test(cur().v) && cur().v !== 'var')) return null;
    let name = T[p++].v;
    const args: TypeRef[] = [];
    while (is('.') && at(1).t === 'id' && /^\p{Lu}/u.test(at(1).v)) {
      p += 2;
      name = T[p - 1].v;
    }
    if (is('<')) {
      p++;
      while (!is('>')) {
        if (eat('?')) {
          if (eat('extends') || eat('super')) type();
        } else {
          const a = type();
          if (!a) return null;
          args.push(a);
        }
        if (!eat(',')) break;
      }
      if (!eat('>')) return null;
    }
    let dims = 0;
    while (is('[') && at(1).v === ']') {
      p += 2;
      dims++;
    }
    return { name, dims, args };
  }
  /** Tipos de TypeScript: se leen y se ignoran. */
  function skipTs() {
    const one = () => {
      if (eat('{')) {
        let d = 1;
        while (d && cur().t !== 'end') {
          if (is('{')) d++;
          if (is('}')) d--;
          p++;
        }
      } else if (eat('(')) {
        let d = 1;
        while (d && cur().t !== 'end') {
          if (is('(')) d++;
          if (is(')')) d--;
          p++;
        }
        if (eat('=>')) one();
      } else if (cur().t === 'str' || cur().t === 'num') p++;
      else {
        eat('keyof');
        eat('readonly');
        ident('un tipo');
        while (eat('.')) ident();
        if (is('<')) {
          p++;
          do one();
          while (eat(','));
          need('>');
        }
      }
      while (is('[')) {
        p++;
        if (!is(']')) one();
        need(']');
      }
    };
    eat('|');
    do one();
    while (eat('|') || eat('&'));
  }
  const tsType = () => {
    if (!java && eat(':')) skipTs();
  };

  function pattern(): Pattern | null {
    const arr = is('[');
    if (java || (!arr && !is('{'))) return null;
    p++;
    const items: Pattern['items'] = [],
      close = arr ? ']' : '}';
    while (!is(close)) {
      if (arr && is(',')) {
        p++;
        items.push({ key: '', name: '' });
        continue;
      }
      const rest = eat('...');
      let inner = arr ? pattern() : null;
      const key = inner ? '' : cur().t === 'str' ? T[p++].v : ident();
      let name = key;
      if (!arr && eat(':')) {
        inner = pattern();
        name = inner ? '' : ident();
      }
      items.push({ key, name, rest, pat: inner ?? undefined, def: eat('=') ? expr() : undefined });
      if (!eat(',')) break;
    }
    need(close);
    return { arr, items };
  }
  function params(): Param[] {
    const out: Param[] = [];
    need('(');
    while (!is(')')) {
      eat('final');
      const spread = eat('...');
      const pat = pattern();
      if (pat) {
        tsType();
        out.push({ name: 'datos', pat, init: eat('=') ? expr() : undefined });
      } else {
        const t = java
          ? (type() ?? fail(`A este parámetro le falta su tipo, por ejemplo «int ${cur().v}».`))
          : undefined;
        const more = java ? eat('...') : spread,
          name = ident('el nombre del parámetro');
        if (!java) eat('?');
        tsType();
        out.push({
          name,
          more,
          type: more && t ? { ...t, dims: t.dims + 1 } : t,
          init: !java && eat('=') ? expr() : undefined,
        });
      }
      if (!eat(',')) break;
    }
    need(')', 'para cerrar los parámetros');
    return out;
  }
  function block(): Node {
    const line = cur().line;
    need('{');
    const body: Node[] = [];
    while (!is('}')) {
      if (cur().t === 'end') fail('Falta cerrar una llave }.', line);
      body.push(stmt());
    }
    p++;
    return { k: 'block', body, line };
  }
  const body = (): Node => (is('{') ? block() : stmt());

  function mods() {
    const m = new Set<string>();
    for (;;) {
      if (is('@') && at(1).v !== 'interface') {
        p++;
        ident();
        while (eat('.')) ident();
        if (is('(')) {
          let d = 0;
          do {
            if (is('(')) d++;
            if (is(')')) d--;
            p++;
          } while (d && cur().t !== 'end');
        }
      } else if (
        cur().t === 'id' &&
        MODS.has(cur().v) &&
        !(cur().v === 'default' && (at(1).v === ':' || at(1).v === '->'))
      )
        m.add(T[p++].v);
      else return m;
    }
  }
  const classAhead = () =>
    ['class', 'interface', 'record', 'enum'].includes(cur().v) &&
    at(1).t === 'id' &&
    (cur().v !== 'record' || ['(', '<'].includes(at(2).v));
  function klass(m: Set<string>): Node {
    const line = cur().line,
      kind = T[p++].v as ClassNode['kind'],
      name = ident('el nombre de la clase');
    if (is('<')) {
      while (!eat('>')) p++;
    }
    const c: ClassNode = { k: 'class', name, kind, impl: [], mods: m, fields: [], methods: [], line };
    if (kind === 'record') c.comps = params();
    if (eat('extends')) {
      if (kind === 'interface')
        do c.impl.push((type() ?? fail('Falta el nombre después de extends.')).name);
        while (eat(','));
      else {
        c.ext = java ? (type() ?? fail('Falta el nombre después de extends.')).name : ident();
      }
    }
    if (eat('implements'))
      do c.impl.push(java ? (type() ?? fail('Falta el nombre después de implements.')).name : ident());
      while (eat(','));
    need('{', `para abrir ${name}`);
    if (kind === 'enum') {
      c.values = [];
      while (cur().t === 'id') {
        c.values.push(ident());
        if (!eat(',')) break;
      }
      eat(';');
    }
    while (!is('}')) {
      if (cur().t === 'end') fail(`Falta cerrar la llave de ${name}.`, line);
      if (eat(';')) continue;
      const mm = mods(),
        l = cur().line;
      if (java && cur().t === 'id' && at(1).v === '(') {
        const n = ident();
        if (n !== name) fail(`Al método ${n} le falta decir qué devuelve (por ejemplo void o int).`, l);
        c.methods.push({ name: '<init>', params: params(), body: block(), mods: mm, line: l });
        continue;
      }
      if (java && classAhead()) {
        fail('Aquí cada clase va por separado, no una dentro de otra.', l);
      }
      if (is('<')) {
        while (!eat('>')) p++;
      }
      if (!java && (is('get') || is('set')) && at(1).t === 'id' && at(2).v === '(') mm.add(T[p++].v);
      const async = !java && is('async') && at(1).t === 'id' ? (p++, true) : false;
      const t = java ? (type() ?? fail(`No entiendo esta parte de la clase: ${show()}.`)) : undefined,
        n = ident('el nombre del campo o método');
      if (is('(')) {
        const ps = params();
        tsType();
        if (eat('throws'))
          do type();
          while (eat(','));
        const has = is('{');
        if (async) mm.add('async');
        c.methods.push({
          name: !java && n === 'constructor' ? '<init>' : n,
          params: ps,
          type: t,
          body: has ? block() : (need(';'), null),
          mods: mm,
          line: l,
        });
        if (!has && kind !== 'interface' && !mm.has('abstract')) fail(`El método ${n} no tiene cuerpo.`, l);
      } else {
        if (!java) eat('?');
        tsType();
        c.fields.push({ name: n, type: t, init: eat('=') ? init(t) : undefined, mods: mm, line: l });
        while (eat(','))
          c.fields.push({ name: ident(), type: t, init: eat('=') ? init(t) : undefined, mods: mm, line: l });
        end();
      }
    }
    p++;
    return c as unknown as Node;
  }
  const init = (t?: TypeRef): Node =>
    java && is('{') ? arrayLit(t && { ...t, dims: Math.max(0, t.dims - 1) }) : expr();
  function arrayLit(t?: TypeRef): Node {
    const line = cur().line;
    need('{');
    const items: Node[] = [];
    while (!is('}')) {
      items.push(init(t));
      if (!eat(',')) break;
    }
    need('}');
    return { k: 'array', items, type: t, line };
  }

  function stmt(): Node {
    const line = cur().line;
    if (is('{')) return block();
    if (eat(';')) return { k: 'block', body: [], line };
    if (eat('if')) {
      need('(', 'después de if');
      const test = expr();
      need(')', 'para cerrar la condición');
      const yes = body();
      return { k: 'if', test, yes, no: eat('else') ? body() : null, line };
    }
    if (eat('while')) {
      need('(');
      const test = expr();
      need(')', 'para cerrar la condición');
      return { k: 'while', test, body: body(), line };
    }
    if (eat('do')) {
      const b = body();
      if (!eat('while')) fail('Después de do { } va while (condición);');
      need('(');
      const test = expr();
      need(')');
      end();
      return { k: 'do', test, body: b, line };
    }
    if (eat('for')) {
      need('(', 'después de for');
      const each = attempt(() => {
        eat('final');
        const t = java ? type() : eat('const') || eat('let') || eat('var') ? undefined : null;
        if (t === null) return null;
        const pat = pattern(),
          name = pat ? '' : ident();
        if (!eat(java ? ':' : 'of')) return null;
        return { name, pat, t };
      });
      if (each) {
        const list = expr();
        need(')');
        return { k: 'each', ...each, list, body: body(), line };
      }
      const first = is(';') ? (p++, null) : simple();
      if (first) need(';', 'entre las tres partes del for');
      const test = is(';') ? null : expr();
      need(';', 'entre las tres partes del for');
      const step: Node[] = [];
      while (!is(')')) {
        step.push(expr());
        if (!eat(',')) break;
      }
      need(')', 'para cerrar el for');
      return { k: 'for', first, test, step, body: body(), line };
    }
    if (eat('return')) {
      const none = is(';') || is('}') || (!java && cur().line !== line);
      const value = none ? null : expr();
      end();
      return { k: 'return', value, line };
    }
    if (is('break') || is('continue')) {
      const k = T[p++].v,
        label = cur().t === 'id' && cur().line === line ? ident() : '';
      end();
      return { k, label, line };
    }
    if (cur().t === 'id' && at(1).v === ':' && ['for', 'while', 'do'].includes(at(2).v)) {
      const name = ident();
      p++;
      return { k: 'label', name, body: stmt(), line };
    }
    if (is('yield') && java && at(1).v !== '=') {
      p++;
      const value = expr();
      end();
      return { k: 'yield', value, line };
    }
    if (eat('throw')) {
      const value = expr();
      end();
      return { k: 'throw', value, line };
    }
    if (eat('try')) {
      const b = block(),
        catches: Node[] = [];
      let fin: Node | null = null;
      while (eat('catch')) {
        let types: string[] = [],
          name = '';
        if (eat('(')) {
          if (java)
            do types.push((type() ?? fail('Falta el tipo de la excepción.')).name);
            while (eat('|'));
          name = ident();
          tsType();
          need(')');
        }
        catches.push({ k: 'catch', types, name, body: block(), line });
      }
      if (eat('finally')) fin = block();
      if (!catches.length && !fin) fail('A este try le falta su catch.', line);
      return { k: 'try', body: b, catches, fin, line };
    }
    if (is('switch')) {
      const s = switchNode();
      eat(';');
      return { k: 'expr', e: s, line };
    }
    if (!java && ['import', 'export'].includes(cur().v)) {
      if (is('import')) {
        while (cur().line === line && cur().t !== 'end') p++;
        return { k: 'block', body: [], line };
      }
      p++;
      eat('default');
      return stmt();
    }
    if (!java && is('type') && at(1).t === 'id') {
      p += 2;
      if (is('<')) while (!eat('>')) p++;
      need('=');
      skipTs();
      eat(';');
      return { k: 'block', body: [], line };
    }
    if (!java && is('interface') && at(1).t === 'id') {
      p += 2;
      if (is('<')) while (!eat('>')) p++;
      if (eat('extends'))
        do ident();
        while (eat(','));
      skipTs();
      return { k: 'block', body: [], line };
    }
    if (!java && (is('function') || (is('async') && at(1).v === 'function'))) {
      const f = fn();
      return { k: 'func', name: f.name, fn: f, line };
    }
    const save = p,
      m = mods();
    if (classAhead()) return klass(m);
    if (m.size && !java) p = save;
    if (java) {
      // método suelto: los retos piden solo la parte que importa
      const loose = attempt(() => {
        if (is('<')) while (!eat('>')) p++;
        const t = type();
        if (!t || cur().t !== 'id' || at(1).v !== '(') return null;
        return { t, n: ident() };
      });
      if (loose) {
        const ps = params();
        if (eat('throws'))
          do type();
          while (eat(','));
        return {
          k: 'func',
          name: loose.n,
          fn: { k: 'fn', name: loose.n, params: ps, body: block(), type: loose.t, line },
          line,
        };
      }
      if (m.size && !m.has('final')) fail(`Después de «${[...m].join(' ')}» esperaba un método o una clase.`, line);
      const s = simple(m.has('final'));
      need(';');
      return s;
    }
    const s = simple();
    end();
    return s;
  }
  function simple(final = false): Node {
    const line = cur().line;
    if (java) {
      if (eat('final')) final = true;
      const d = attempt(() => {
        const t = type();
        return t && cur().t === 'id' && ['=', ';', ',', ':', '['].includes(at(1).v)
          ? t
          : t && cur().t === 'id' && at(1).t !== 'op'
            ? t
            : null;
      });
      if (d) {
        const vars = [one(d)];
        while (eat(',')) vars.push(one(d));
        return { k: 'let', vars, line };
      }
      function one(t: TypeRef) {
        const name = ident('el nombre de la variable');
        return { name, type: t, final, init: eat('=') ? init(t) : null };
      }
    } else if (is('const') || is('let') || is('var')) {
      const kw = T[p++].v,
        vars: Node[] = [];
      do {
        const pat = pattern();
        if (pat) {
          tsType();
          need('=');
          vars.push({ k: 'v', line, name: '', pat, final: kw === 'const', init: expr() });
        } else {
          const name = ident('el nombre de la variable');
          tsType();
          const i = eat('=') ? expr() : null;
          if (kw === 'const' && !i) fail(`A la constante ${name} le falta su valor.`, line);
          vars.push({ k: 'v', line, name, final: kw === 'const', init: i });
        }
      } while (eat(','));
      return { k: 'let', vars, line };
    }
    const e = expr();
    if (!['assign', 'inc', 'call', 'new', 'switch', 'await', 'cond'].includes(e.k))
      fail('Esta línea no hace nada: calcula algo, pero no lo guarda ni lo usa.', line);
    return { k: 'expr', e, line };
  }
  function fn(): Node {
    const line = cur().line,
      async = eat('async');
    need('function');
    const name = cur().t === 'id' ? ident() : '';
    if (is('<')) while (!eat('>')) p++;
    const ps = params();
    tsType();
    return { k: 'fn', name, params: ps, body: block(), async, line };
  }
  function switchNode(): Node {
    const line = cur().line;
    p++;
    need('(');
    const value = expr();
    need(')');
    need('{');
    const cases: Node[] = [];
    while (!is('}')) {
      if (cur().t === 'end') fail('Falta cerrar la llave del switch.', line);
      let tests: Node[] | null = null;
      const l = cur().line;
      if (eat('default')) tests = null;
      else {
        if (!eat('case')) fail(`Dentro de switch esperaba case o default, no ${show()}.`);
        const pat = java
          ? attempt(() => {
              const t = type();
              return t && cur().t === 'id' && !is('when')
                ? ({ k: 'pat', type: t, name: ident(), when: eat('when') ? ternary() : null, line: l } as Node)
                : null;
            })
          : null;
        tests = [pat ?? ternary()];
        while (eat(',')) {
          if (eat('default')) {
            tests = null;
            break;
          }
          tests.push(ternary());
        }
      }
      if (java && eat('->')) {
        const b = is('{')
          ? block()
          : is('throw')
            ? stmt()
            : (() => {
                const e = expr();
                need(';');
                return { k: 'yield', value: e, soft: true, line: l } as Node;
              })();
        cases.push({ k: 'case', tests, body: [b], arrow: true, line: l });
      } else {
        need(':');
        const b: Node[] = [];
        while (!is('case') && !is('default') && !is('}')) b.push(stmt());
        cases.push({ k: 'case', tests, body: b, line: l });
      }
    }
    p++;
    return { k: 'switch', value, cases, line };
  }

  function lambda(): Node | null {
    const arrow = java ? '->' : '=>',
      line = cur().line;
    const found = attempt(() => {
      const async = !java && is('async') && at(1).v !== '=>' ? eat('async') : false;
      let ps: Param[];
      if (cur().t === 'id' && at(1).v === arrow) ps = [{ name: ident() }];
      else if (is('(')) {
        if (java) {
          p++;
          ps = [];
          while (!is(')')) {
            const t = attempt(() => {
              const x = type();
              return x && cur().t === 'id' ? x : null;
            });
            ps.push({ name: ident(), type: t ?? undefined });
            if (!eat(',')) break;
          }
          if (!eat(')')) return null;
        } else {
          ps = params();
          tsType();
        }
        if (!is(arrow)) return null;
      } else return null;
      p++;
      return { ps, async };
    });
    if (!found) return null;
    return is('{')
      ? { k: 'fn', name: '', params: found.ps, body: block(), async: found.async, arrow: true, line }
      : { k: 'fn', name: '', params: found.ps, expr: expr(), async: found.async, arrow: true, line };
  }
  function expr(): Node {
    const l = lambda();
    if (l) return l;
    const left = ternary();
    if (cur().t === 'op' && ASSIGN.has(cur().v)) {
      const op = T[p++].v,
        line = prevLine();
      if (!['id', 'dot', 'idx'].includes(left.k)) fail('A la izquierda del = va una variable.', line);
      return { k: 'assign', op, left, right: expr(), line };
    }
    return left;
  }
  function ternary(): Node {
    const c = binary(0);
    if (!is('?')) return c;
    p++;
    const yes = expr();
    need(':', 'en la decisión corta ( ? : )');
    return { k: 'cond', test: c, yes, no: expr(), line: c.line };
  }
  function binary(min: number): Node {
    let l = unary();
    for (;;) {
      // «>>» llega como dos «>», porque también cierra genéricos: List<List<Integer>>.
      let op = cur().v;
      const next = (k: number) => at(k).v === '>' && at(k).t === 'op' && at(k).end === cur().end + k;
      if (op === '>' && next(1)) op = next(2) ? '>>>' : '>>';
      if (op === '>' && at(1).v === '>=' && at(1).end === cur().end + 2) return l;
      const pr = cur().t === 'op' || op === 'instanceof' || op === 'in' ? PREC[op] : undefined;
      if (pr === undefined || pr < min) return l;
      const line = cur().line;
      p += op === '>>' ? 2 : op === '>>>' ? 3 : 1;
      if (op === 'instanceof') {
        const t = java ? type()! : { name: ident(), dims: 0, args: [] };
        l = { k: 'is', e: l, type: t, bind: java && cur().t === 'id' ? ident() : '', line };
        continue;
      }
      l = { k: 'bin', op, l, r: binary(op === '**' ? pr : pr + 0.1), line };
    }
  }
  function unary(): Node {
    const line = cur().line;
    if (is('!') || is('-') || is('+') || is('~')) {
      const op = T[p++].v;
      return { k: 'un', op, e: unary(), line };
    }
    if (is('++') || is('--')) {
      const op = T[p++].v;
      return { k: 'inc', op, e: unary(), pre: true, line };
    }
    if (!java && eat('typeof')) return { k: 'typeof', e: unary(), line };
    if (!java && eat('await')) return { k: 'await', e: unary(), line };
    if (java && is('(')) {
      const cast = attempt(() => {
        p++;
        const t = type();
        if (!t || !eat(')')) return null;
        return PRIMS.has(t.name) || (cur().t !== 'op' && cur().t !== 'end') || is('(') ? t : null;
      });
      if (cast) return { k: 'cast', type: cast, e: unary(), line };
    }
    return postfix(primary());
  }
  function args(): Node[] {
    const out: Node[] = [];
    need('(');
    while (!is(')')) {
      if (!java && eat('...')) out.push({ k: 'spread', e: expr(), line: cur().line });
      else out.push(expr());
      if (!eat(',')) break;
    }
    need(')', 'para cerrar el paréntesis');
    return out;
  }
  function postfix(e: Node): Node {
    for (;;) {
      const line = cur().line;
      if (is('?.') && at(1).v === '[') {
        p += 2;
        const i = expr();
        need(']');
        e = { k: 'idx', e, i, opt: true, line };
        continue;
      }
      if (is('?.') && at(1).v === '(') {
        p++;
        e = { k: 'call', fn: e, args: args(), opt: true, line };
        continue;
      }
      if (is('.') || is('?.')) {
        const opt = T[p++].v === '?.';
        if (java && is('<')) while (!eat('>')) p++;
        const name = ident('un nombre después del punto');
        e = is('(') ? { k: 'call', obj: e, name, args: args(), opt, line } : { k: 'dot', e, name, opt, line };
      } else if (is('[')) {
        p++;
        const i = expr();
        need(']', 'para cerrar el corchete');
        e = { k: 'idx', e, i, line };
      } else if (
        is('<') &&
        !java &&
        attempt(() => {
          p++;
          do skipTs();
          while (eat(','));
          return eat('>') && is('(') ? true : null;
        })
      )
        continue; // useState<string>(…)
      else if (is('(') && !java) e = { k: 'call', fn: e, args: args(), line };
      else if (is('::')) {
        p++;
        e = { k: 'ref', e, name: ident(), line };
      } else if ((is('++') || is('--')) && cur().line === prevLine()) {
        const op = T[p++].v;
        e = { k: 'inc', op, e, pre: false, line };
      } else if (!java && is('!') && at(1).v !== '=')
        p++; // «valor!» de TypeScript
      else if (!java && is('as')) {
        p++;
        skipTs();
      } else return e;
    }
  }
  function primary(): Node {
    const t = cur(),
      line = t.line;
    if (t.t === 'num') {
      p++;
      return { k: 'lit', v: t.n, dbl: java && t.dbl, line };
    }
    if (t.t === 'str') {
      p++;
      return { k: 'lit', v: t.v, line };
    }
    if (t.t === 'chr') {
      p++;
      return { k: 'chr', v: t.v, line };
    }
    if (t.t === 're') {
      p++;
      return { k: 're', v: t.v, flags: t.flags, line };
    }
    if (t.t === 'tpl') {
      p++;
      return template(t);
    }
    if (is('(')) {
      p++;
      const e = expr();
      need(')', 'para cerrar el paréntesis');
      return { k: 'par', e, line };
    }
    if (is('[') && !java) {
      p++;
      const items: Node[] = [];
      while (!is(']')) {
        items.push(eat('...') ? { k: 'spread', e: expr(), line } : expr());
        if (!eat(',')) break;
      }
      need(']');
      return { k: 'array', items, line };
    }
    if (is('{') && !java) {
      p++;
      const props: Node[] = [];
      while (!is('}')) {
        if (eat('...')) props.push({ k: 'spread', e: expr(), line });
        else if (eat('[')) {
          const key = expr();
          need(']');
          need(':');
          props.push({ k: 'prop', key, value: expr(), line });
        } else {
          const key = cur().t === 'str' || cur().t === 'num' ? T[p++].v : ident('el nombre de una propiedad');
          if (is('(')) {
            const ps = params();
            props.push({ k: 'prop', name: key, value: { k: 'fn', name: key, params: ps, body: block(), line }, line });
          } else props.push({ k: 'prop', name: key, value: eat(':') ? expr() : { k: 'id', name: key, line }, line });
        }
        if (!eat(',')) break;
      }
      need('}', 'para cerrar el objeto');
      return { k: 'object', props, line };
    }
    if (!java && (is('function') || (is('async') && at(1).v === 'function'))) return fn();
    if (is('switch') && java) return switchNode();
    if (eat('new')) {
      if (!java) {
        const name = ident();
        if (is('<'))
          attempt(() => {
            p++;
            do skipTs();
            while (eat(','));
            return eat('>') ? true : null;
          });
        return { k: 'new', name, args: is('(') ? args() : [], line };
      }
      const name = cur().v,
        save = p;
      const ty =
        attempt(() => {
          const n = ident();
          if (is('<')) {
            p++;
            while (!is('>')) {
              if (!type()) return null;
              if (!eat(',')) break;
            }
            if (!eat('>')) return null;
          }
          return { name: n, dims: 0, args: [] } as TypeRef;
        }) ?? fail(`No entiendo «new ${name}».`);
      if (is('[')) {
        if (at(1).v === ']') {
          p = save;
          const full = type()!;
          return arrayLit({ ...full, dims: full.dims - 1 });
        }
        const sizes: Node[] = [];
        while (is('[') && at(1).v !== ']') {
          p++;
          sizes.push(expr());
          need(']');
        }
        return { k: 'newarr', type: ty, sizes, line };
      }
      if (!is('(')) fail(`Después de new ${ty.name} van paréntesis.`);
      return { k: 'new', name: ty.name, args: args(), line };
    }
    if (t.t === 'id') {
      if (java && t.v === 'java' && at(1).v === '.') {
        while (cur().t === 'id' && /^\p{Ll}/u.test(cur().v) && at(1).v === '.') p += 2;
        return primary();
      }
      p++;
      if (t.v === 'true' || t.v === 'false') return { k: 'lit', v: t.v === 'true', line };
      if (t.v === 'null' || (t.v === 'undefined' && !java))
        return { k: 'lit', v: t.v === 'null' ? null : undefined, line };
      if (java && PRIMS.has(t.v) && is('::')) return { k: 'id', name: t.v, line };
      if (java && is('[') && at(1).v === ']') {
        p += 2;
        return { k: 'id', name: `${t.v}[]`, line };
      }
      if (is('(') && java) return { k: 'call', name: t.v, args: args(), line };
      return { k: 'id', name: t.v, line };
    }
    return fail(
      t.t === 'end' ? 'El código se corta antes de terminar. Falta algo al final.' : `No esperaba «${t.v}» aquí.`,
      t.t === 'end' ? prevLine() : line,
    );
  }
  function template(t: Tok): Node {
    const parts: (string | Node)[] = [];
    let s = t.v,
      i;
    while ((i = s.indexOf('${')) >= 0) {
      const j = closing(s, i + 2) + 1;
      parts.push(s.slice(0, i));
      parts.push(parse(s.slice(i + 2, j - 1), 'js', true)[0]);
      s = s.slice(j);
    }
    parts.push(s);
    return { k: 'tpl', parts, line: t.line };
  }

  if (single) {
    const e = expr();
    if (cur().t !== 'end') fail(`No esperaba ${show()} aquí.`);
    return [e];
  }
  while (is('package') || (java && is('import'))) {
    while (!is(';') && cur().t !== 'end') p++;
    need(';');
  }
  const out: Node[] = [];
  while (cur().t !== 'end') {
    if (is('}')) fail('Sobra una llave }.');
    out.push(stmt());
  }
  return out;
}
