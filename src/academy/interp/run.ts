// Recorre el árbol de parse.ts. Todo ocurre en memoria: sin red, sin DOM, sin eval, con tope de pasos, de salida y de llamadas.
// Java pequeño: enteros y decimales se distinguen, los tipos se respetan al guardar y las excepciones se pueden atrapar.
import {
  CodeError,
  PRIMS,
  parse,
  type ClassNode,
  type Lang,
  type Method,
  type Node,
  type Param,
  type Pattern,
  type TypeRef,
} from './parse';
import { callMethod, construct, jsGlobal, staticCall, staticField } from './lib';

export class Dbl {
  constructor(public n: number) {}
}
export class Chr {
  constructor(public c: string) {}
}
export class Arr {
  constructor(
    public a: unknown[],
    public type?: TypeRef,
  ) {}
}
export class Coll {
  constructor(
    public kind: 'list' | 'set' | 'deque' | 'pq' | 'stream',
    public a: unknown[],
    public fixed = false,
    public cmp?: unknown,
  ) {}
}
export class MapV {
  m = new Map<string, [unknown, unknown]>();
  constructor(
    public sorted = false,
    public fixed = false,
  ) {}
}
export class Opt {
  constructor(public v: unknown) {}
}
export class Sb {
  constructor(public s: string) {}
}
export class Re {
  constructor(public re: RegExp) {}
}
export class DateV {
  constructor(public d: Date) {}
}
/** «wait»: todavía no llega; se avisa a quienes esperan con then. */
export class PromiseV {
  wait?: (() => void)[];
  constructor(
    public v: unknown,
    public err?: Thrown,
  ) {}
}
export class Host {
  constructor(
    public name: string,
    public methods: Record<string, (...a: unknown[]) => unknown>,
  ) {}
}
export class Fn {
  constructor(
    public node: Node,
    public env: Env,
    public self: Obj | null,
    public cls: Cls | null,
    public native?: (...a: unknown[]) => unknown,
  ) {}
}
export type Cls = { name: string; node: ClassNode; ext: string | null; statics: Map<string, unknown> };
export class Obj {
  f = new Map<string, unknown>();
  constructor(
    public cls: string,
    public def: Cls | null,
  ) {}
}
export class Thrown extends Error {
  constructor(
    public obj: Obj,
    public line = 0,
  ) {
    super(String(obj.f.get('message') ?? ''));
  }
}
type Var = { v: unknown; type?: TypeRef; final?: boolean; set: boolean; host?: boolean };
export class Env {
  vars = new Map<string, Var>();
  constructor(public up: Env | null) {}
  find(n: string): Var | undefined {
    for (let e: Env | null = this; e; e = e.up) {
      const v = e.vars.get(n);
      if (v) return v;
    }
  }
}

class Break extends Error {
  constructor(public label = '') {
    super();
  }
}
class Continue extends Error {
  constructor(public label = '') {
    super();
  }
}
class Return extends Error {
  constructor(public v: unknown) {
    super();
  }
}
class Yield extends Error {
  constructor(public v: unknown) {
    super();
  }
}

/** Padre de cada excepción conocida. */
export const EXC: Record<string, string> = {
  Exception: 'Throwable',
  RuntimeException: 'Exception',
  ArithmeticException: 'RuntimeException',
  IllegalArgumentException: 'RuntimeException',
  IllegalStateException: 'RuntimeException',
  NumberFormatException: 'IllegalArgumentException',
  NullPointerException: 'RuntimeException',
  IndexOutOfBoundsException: 'RuntimeException',
  ArrayIndexOutOfBoundsException: 'IndexOutOfBoundsException',
  StringIndexOutOfBoundsException: 'IndexOutOfBoundsException',
  UnsupportedOperationException: 'RuntimeException',
  NoSuchElementException: 'RuntimeException',
  InputMismatchException: 'NoSuchElementException',
  ClassCastException: 'RuntimeException',
  IOException: 'Exception',
  Error: 'Throwable',
};
const LIMIT = { steps: 60000, out: 6000, depth: 180 };
const WRAP: Record<string, string> = {
  Integer: 'int',
  Long: 'long',
  Double: 'double',
  Boolean: 'boolean',
  Character: 'char',
};

export class Machine {
  private label = '';
  out = '';
  steps = 0;
  depth = 0;
  line = 0;
  input: string[];
  classes = new Map<string, Cls>();
  globals = new Env(null);
  funcs = new Map<string, Method[]>();
  constructor(
    public lang: Lang,
    input: string[] = [],
    host: Record<string, unknown> = {},
  ) {
    this.input = [...input];
    for (const [k, v] of Object.entries(host)) this.globals.vars.set(k, { v, set: true, final: true, host: true });
  }
  get java() {
    return this.lang === 'java';
  }

  fail(m: string, line = this.line): never {
    throw new CodeError(m, line);
  }
  toss(cls: string, message: string | null, line = this.line): never {
    const o = new Obj(cls, this.classes.get(cls) ?? null);
    o.f.set('message', message);
    throw new Thrown(o, line);
  }
  tick(n: Node) {
    this.line = n.line || this.line;
    if (++this.steps > LIMIT.steps)
      this.fail('Esto nunca termina: hay un ciclo que no llega a su fin. Revisa qué cambia en cada vuelta.');
  }
  print(s: string) {
    this.out += s;
    if (this.out.length > LIMIT.out) this.fail('Imprimiste demasiado. ¿El ciclo sabe cuándo parar?');
  }

  /** Carga clases y funciones; en Java con main, lo ejecuta. En JavaScript corre de arriba abajo. */
  load(src: string) {
    const nodes = parse(src, this.lang);
    for (const n of nodes) if (n.k === 'class') this.define(n as unknown as ClassNode);
    for (const n of nodes)
      if (n.k === 'func') {
        const m: Method = {
          name: n.name,
          params: n.fn.params,
          body: n.fn.body,
          type: n.fn.type,
          mods: new Set(n.fn.async ? ['async'] : []),
          line: n.line,
        };
        if (this.java) this.funcs.set(n.name, [...(this.funcs.get(n.name) ?? []), m]);
        else this.globals.vars.set(n.name, { v: new Fn(n.fn, this.globals, null, null), set: true });
      }
    for (const c of this.classes.values()) {
      this.check(c);
      for (const f of c.node.fields)
        if (f.mods.has('static'))
          c.statics.set(
            f.name,
            this.fit(f.init ? this.ev(f.init, new Env(this.globals), null, c) : this.zero(f.type), f.type, f.line),
          );
    }
    for (const n of nodes) if (n.k !== 'class' && n.k !== 'func') this.ex(n, this.globals, null, null);
    if (!this.java) return;
    for (const c of this.classes.values()) {
      const m = c.node.methods.find((x) => x.name === 'main' && x.mods.has('static'));
      if (m) {
        this.invoke(m, [new Arr([])], null, c);
        return;
      }
    }
    const main = this.funcs.get('main')?.[0];
    if (main) this.invoke(main, main.params.length ? [new Arr([])] : [], null, null);
  }
  /** Evalúa una expresión suelta, como la de un caso de prueba. */
  eval(src: string) {
    return this.ev(parse(src, this.lang, true)[0], this.globals, null, null);
  }

  private define(n: ClassNode) {
    if (this.classes.has(n.name)) this.fail(`La clase ${n.name} está dos veces.`, n.line);
    const c: Cls = { name: n.name, node: n, ext: n.ext ?? null, statics: new Map() };
    for (const v of n.values ?? []) {
      const o = new Obj(n.name, c);
      o.f.set('$name', v);
      c.statics.set(v, o);
    }
    this.classes.set(n.name, c);
  }
  /** Lo que el compilador reclamaría al leer la clase. */
  private check(c: Cls) {
    const n = c.node;
    if (n.ext && !this.classes.has(n.ext) && !EXC[n.ext] && n.ext !== 'Throwable')
      this.fail(`No existe la clase ${n.ext}, de la que ${n.name} quiere heredar.`, n.line);
    const parent = n.ext ? this.classes.get(n.ext) : null;
    if (parent && n.kind === 'class' && parent.node.kind === 'interface')
      this.fail(`${n.ext} es una interfaz: se usa con implements, no con extends.`, n.line);
    for (const i of n.impl) {
      const t = this.classes.get(i);
      if (t && t.node.kind !== 'interface')
        this.fail(`${i} es una clase: se usa con extends, no con implements.`, n.line);
      if (
        !t &&
        !['Comparable', 'Runnable', 'Serializable', 'Supplier', 'Function', 'Predicate', 'Consumer'].includes(i)
      )
        this.fail(`No existe la interfaz ${i}.`, n.line);
    }
    if (n.kind === 'interface' || n.mods.has('abstract')) return;
    for (const m of this.pending(c)) this.fail(`A ${n.name} le falta escribir el método ${m}().`, n.line);
  }
  private pending(c: Cls): string[] {
    const need = new Set<string>(),
      seen = new Set<string>();
    const walk = (x: Cls | undefined) => {
      if (!x) return;
      for (const m of x.node.methods) {
        if (m.body) {
          if (!need.has(m.name)) seen.add(m.name);
        } else if (!seen.has(m.name) && x !== c) need.add(m.name);
      }
      if (x.node.comps) for (const p of x.node.comps) seen.add(p.name);
      walk(this.classes.get(x.ext ?? ''));
      for (const i of x.node.impl) walk(this.classes.get(i));
    };
    walk(c);
    return [...need].filter((n) => !seen.has(n) && !this.lookup(c.name, n).some((m) => m.m.body));
  }
  lookup(cls: string, name: string): { m: Method; c: Cls }[] {
    const c = this.classes.get(cls);
    if (!c) return [];
    const own = c.node.methods.filter((m) => m.name === name).map((m) => ({ m, c }));
    return [
      ...own,
      ...(name === '<init>'
        ? []
        : [...(c.ext ? this.lookup(c.ext, name) : []), ...c.node.impl.flatMap((i) => this.lookup(i, name))]),
    ];
  }
  isA(cls: string | null, want: string): boolean {
    if (!cls) return false;
    if (cls === want || want === 'Object' || want === 'Throwable') return true;
    const c = this.classes.get(cls);
    return this.isA(c?.ext ?? EXC[cls] ?? null, want) || Boolean(c?.node.impl.some((i) => this.isA(i, want)));
  }

  zero(t?: TypeRef): unknown {
    if (!t || t.dims) return null;
    return t.name === 'int' || t.name === 'long' || t.name === 'short' || t.name === 'byte'
      ? 0
      : t.name === 'double' || t.name === 'float'
        ? new Dbl(0)
        : t.name === 'boolean'
          ? false
          : t.name === 'char'
            ? new Chr('\0')
            : null;
  }
  typeName(v: unknown): string {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number') return this.java ? 'int' : 'number';
    if (v instanceof Dbl) return 'double';
    if (typeof v === 'string') return 'String';
    if (typeof v === 'boolean') return 'boolean';
    if (v instanceof Chr) return 'char';
    if (v instanceof Obj) return v.cls;
    if (v instanceof Arr) return `${v.type?.name ?? 'Object'}[]`;
    if (v instanceof Coll)
      return { list: 'List', set: 'Set', deque: 'Deque', pq: 'PriorityQueue', stream: 'Stream' }[v.kind];
    if (v instanceof MapV) return 'Map';
    if (v instanceof Opt) return 'Optional';
    if (v instanceof Sb) return 'StringBuilder';
    if (v instanceof DateV) return 'LocalDate';
    if (v instanceof Host) return v.name;
    return 'función';
  }
  /** Cabe este valor en este tipo; -1 si no, y menor es mejor (para elegir entre sobrecargas). */
  score(v: unknown, t?: TypeRef): number {
    if (!t || t.name === 'var' || t.name === 'Object' || /^\p{Lu}$/u.test(t.name)) return 3;
    if (t.dims) return v === null || v instanceof Arr ? 0 : -1;
    const n = WRAP[t.name] ?? t.name;
    if (v === null || v === undefined) return PRIMS.has(t.name) ? -1 : 1;
    if (typeof v === 'number')
      return n === 'int'
        ? 0
        : ['long', 'short', 'byte'].includes(n)
          ? 1
          : (n === 'double' || n === 'float') && t.name !== 'Double'
            ? 2
            : t.name === 'Number'
              ? 3
              : -1;
    if (v instanceof Dbl) return n === 'double' || n === 'float' ? 0 : t.name === 'Number' ? 3 : -1;
    if (v instanceof Chr) return n === 'char' ? 0 : n === 'int' ? 2 : -1;
    if (typeof v === 'boolean') return n === 'boolean' ? 0 : -1;
    if (typeof v === 'string') return n === 'String' || n === 'CharSequence' ? 0 : n === 'Comparable' ? 2 : -1;
    if (v instanceof Obj) return v.cls === n ? 0 : this.isA(v.cls, n) ? 1 : -1;
    if (v instanceof Fn || v instanceof Host)
      return this.classes.get(n)?.node.kind === 'interface' || !this.classes.has(n) ? 1 : -1;
    const names: Record<string, string[]> = {
      List: ['List', 'ArrayList', 'LinkedList', 'Collection', 'Iterable'],
      Set: ['Set', 'HashSet', 'TreeSet', 'LinkedHashSet', 'Collection', 'Iterable'],
      Deque: ['Deque', 'Queue', 'ArrayDeque', 'Stack', 'LinkedList', 'Collection'],
      PriorityQueue: ['PriorityQueue', 'Queue'],
      Map: ['Map', 'HashMap', 'TreeMap', 'LinkedHashMap'],
      Stream: ['Stream', 'IntStream', 'DoubleStream'],
    };
    const own = this.typeName(v);
    if (v instanceof Coll && v.cmp === 'LinkedList' && ['Queue', 'Deque'].includes(n)) return 0;
    return (names[own] ?? [own]).includes(n) ? 0 : -1;
  }
  fit(v: unknown, t?: TypeRef, line = this.line): unknown {
    if (!t || !this.java || v === undefined) return v;
    if (this.score(v, t) < 0) {
      if (v === null) this.fail(`Un ${t.name} no puede ser null.`, line);
      if (v instanceof Dbl && ['int', 'long', 'Integer', 'Long'].includes(t.name))
        this.fail(`Un ${t.name} no guarda decimales. Usa double, o convierte con (int).`, line);
      this.fail(`Esperaba ${t.name}${'[]'.repeat(t.dims)} y llegó ${this.typeName(v)}.`, line);
    }
    if ((t.name === 'double' || t.name === 'float') && !t.dims)
      return v instanceof Dbl ? v : new Dbl(v instanceof Chr ? v.c.charCodeAt(0) : (v as number));
    if (t.name === 'int' && v instanceof Chr && !t.dims) return v.c.charCodeAt(0);
    if ((t.name === 'int' || t.name === 'Integer') && typeof v === 'number') return v | 0; // un int se desborda, como en Java
    return v;
  }

  num(v: unknown): number {
    if (typeof v === 'number') return v;
    if (v instanceof Dbl) return v.n;
    if (v instanceof Chr) return v.c.charCodeAt(0);
    if (v === null && this.java) this.toss('NullPointerException', null);
    if (!this.java) return Number(v);
    return this.fail(`Esperaba un número y llegó ${this.typeName(v)}.`);
  }
  bool(v: unknown): boolean {
    if (!this.java) return v instanceof Dbl ? v.n !== 0 : Boolean(v);
    if (typeof v !== 'boolean') this.fail(`Aquí va algo que sea verdadero o falso, y llegó ${this.typeName(v)}.`);
    return v as boolean;
  }
  str(v: unknown, deep = false): string {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (typeof v === 'string') return deep && !this.java ? `'${v}'` : v;
    if (v instanceof Dbl) {
      const x = Math.abs(v.n);
      if (x && Number.isFinite(v.n) && (x >= 1e7 || x < 1e-3)) {
        const [d, e] = v.n.toExponential().split('e');
        return `${d.includes('.') ? d : `${d}.0`}E${Number(e)}`;
      }
      return Number.isInteger(v.n) ? `${v.n}.0` : String(v.n);
    }
    if (v instanceof Chr) return v.c;
    if (v instanceof Sb) return v.s;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (v instanceof Coll) return `[${v.a.map((x) => this.str(x)).join(', ')}]`;
    if (v instanceof MapV)
      return `{${this.entries(v)
        .map(([k, x]) => `${this.str(k)}=${this.str(x)}`)
        .join(', ')}}`;
    if (v instanceof Arr)
      return this.java
        ? `${v.type?.name ?? 'Object'}[]@1b6d3586`
        : deep || true
          ? `[${v.a.map((x) => this.str(x, true)).join(', ')}]`
          : '';
    if (v instanceof Opt) return v.v === null ? 'Optional.empty' : `Optional[${this.str(v.v)}]`;
    if (v instanceof DateV) return v.d.toISOString().slice(0, 10);
    if (v instanceof PromiseV) return 'Promise';
    if (v instanceof Fn || v instanceof Host) return 'función';
    if (v instanceof Obj) {
      if (v.f.has('$name') && this.classes.get(v.cls)?.node.kind === 'enum') return String(v.f.get('$name'));
      if (this.lookup(v.cls, 'toString').length) return String(this.callOn(v, 'toString', []));
      if (this.isExc(v)) {
        const m = v.f.get('message');
        return m === null || m === undefined ? v.cls : `${v.cls}: ${m}`;
      }
      const fields = [...v.f].filter(([k]) => k[0] !== '$');
      if (!this.java)
        return `{${fields.length ? ` ${fields.map(([k, x]) => `${k}: ${this.str(x, true)}`).join(', ')} ` : ''}}`;
      if (v.def?.node.comps)
        return `${v.cls}[${v.def.node.comps.map((c) => `${c.name}=${this.str(v.f.get(c.name))}`).join(', ')}]`;
      return `${v.cls}@7a81197d`;
    }
    return String(v);
  }
  isExc(o: Obj) {
    return this.isA(o.cls, 'Throwable') && (Boolean(EXC[o.cls]) || o.f.has('message'));
  }
  key(v: unknown): string {
    if (v instanceof Obj && v.def?.node.comps)
      return `r${v.cls}(${v.def.node.comps.map((c) => this.key(v.f.get(c.name)))})`;
    if (v instanceof Obj) return `o${this.idOf(v)}`;
    if (v instanceof Coll) return `c${v.a.map((x) => this.key(x))}`;
    return `${typeof v}${v instanceof Dbl ? 'd' : v instanceof Chr ? 'c' : ''}:${this.str(v)}`;
  }
  private ids = new WeakMap<object, number>();
  private nextId = 1;
  private idOf(o: object) {
    let i = this.ids.get(o);
    if (!i) this.ids.set(o, (i = this.nextId++));
    return i;
  }
  equals(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a === null || b === null || a === undefined || b === undefined) return false;
    if (a instanceof Obj && this.lookup(a.cls, 'equals').length) return Boolean(this.callOn(a, 'equals', [b]));
    if (a instanceof MapV && b instanceof MapV)
      return a.m.size === b.m.size && [...a.m].every(([k, [, v]]) => b.m.has(k) && this.equals(v, b.m.get(k)![1]));
    if (a instanceof Arr && b instanceof Arr)
      return a.a.length === b.a.length && a.a.every((x, i) => this.equals(x, b.a[i]));
    if (!this.java && a instanceof Obj && b instanceof Obj)
      return a.f.size === b.f.size && [...a.f].every(([k, v]) => this.equals(v, b.f.get(k)));
    return typeof a === typeof b && this.key(a) === this.key(b);
  }
  compare(a: unknown, b: unknown): number {
    if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
    if (a instanceof DateV && b instanceof DateV) return Math.sign(+a.d - +b.d);
    if (a instanceof Obj && this.lookup(a.cls, 'compareTo').length) return this.num(this.callOn(a, 'compareTo', [b]));
    if (a instanceof Obj) this.toss('ClassCastException', `${a.cls} no dice cómo compararse`);
    return this.num(a) - this.num(b);
  }
  entries(m: MapV): [unknown, unknown][] {
    const e = [...m.m.values()];
    return m.sorted ? e.sort((a, b) => this.compare(a[0], b[0])) : e;
  }
  list(v: unknown): unknown[] {
    if (v instanceof Arr || v instanceof Coll)
      return v instanceof Coll && v.kind === 'set' && v.cmp === 'sorted'
        ? [...v.a].sort((a, b) => this.compare(a, b))
        : v.a;
    if (!this.java && typeof v === 'string') return [...v];
    if (!this.java && v instanceof MapV) return this.entries(v).map((e) => new Arr(e));
    if (v === null || v === undefined) {
      if (this.java) this.toss('NullPointerException', null);
      this.toss('TypeError', `${v} no se puede recorrer`);
    }
    return this.fail(`No se puede recorrer ${this.typeName(v)}.`);
  }

  /** Llama a una lambda, función u objeto con un solo método. */
  apply(f: unknown, args: unknown[]): unknown {
    if (f instanceof Fn) {
      if (f.native) return f.native(...args);
      const n = f.node,
        env = new Env(f.env);
      if (++this.depth > LIMIT.depth) {
        this.depth = 0;
        this.fail('Se llama a sí misma sin parar. Le falta un caso que termine.');
      }
      try {
        this.bind(env, n.params, args);
        const go = () => (n.expr ? this.ev(n.expr, env, f.self, f.cls) : this.runBody(n.body, env, f.self, f.cls));
        return n.async ? this.promise(go) : go();
      } finally {
        this.depth--;
      }
    }
    if (f instanceof Obj && f.def) {
      const names = new Set([
        ...f.def.node.impl.flatMap(
          (i) =>
            this.classes
              .get(i)
              ?.node.methods.filter((m) => !m.body)
              .map((m) => m.name) ?? [],
        ),
        ...f.def.node.methods.map((m) => m.name),
      ]);
      const one = [...names].find((x) => x !== '<init>');
      if (one) return this.callOn(f, one, args);
    }
    return this.fail(
      f === null || f === undefined
        ? 'Aquí hacía falta una función y no hay nada.'
        : `${this.typeName(f)} no es una función.`,
    );
  }
  promise(go: () => unknown): PromiseV {
    try {
      const v = go();
      return v instanceof PromiseV ? v : new PromiseV(v);
    } catch (e) {
      if (e instanceof Thrown) return new PromiseV(undefined, e);
      throw e;
    }
  }
  /** Junta en un arreglo lo que recibe un parámetro «...». */
  private pack(ps: Param[], args: unknown[]): unknown[] {
    const last = ps[ps.length - 1];
    if (!last?.more || (this.java && args.length === ps.length && args[ps.length - 1] instanceof Arr)) return args;
    const rest = args.slice(ps.length - 1),
      t = last.type && { ...last.type, dims: last.type.dims - 1 };
    return [
      ...args.slice(0, ps.length - 1),
      new Arr(
        rest.map((x) => this.fit(x, t)),
        t,
      ),
    ];
  }
  private bind(env: Env, ps: Param[], given: unknown[]) {
    const args = this.pack(ps, given);
    ps.forEach((p, i) => {
      let v = args[i];
      if (v === undefined && p.init) v = this.ev(p.init, env, null, null);
      if (p.pat) {
        this.unpack(env, p.pat, v, false);
        return;
      }
      env.vars.set(p.name, { v: this.fit(v, p.type), type: p.type, set: true });
    });
  }
  /** Reparte un objeto o un arreglo en variables. */
  private unpack(env: Env, pat: Pattern, v: unknown, final: boolean) {
    if (v === null || v === undefined) this.toss('TypeError', `No se puede sacar «${pat.items[0]?.key ?? ''}» de ${v}`);
    const list = pat.arr ? this.list(v) : [],
      used = new Set<string>();
    pat.items.forEach((it, i) => {
      if (!it.name && !it.pat) return;
      used.add(it.key);
      let x: unknown;
      if (it.rest) {
        if (pat.arr) x = new Arr(list.slice(i));
        else {
          const o = new Obj('Object', null);
          if (v instanceof Obj) for (const [k, y] of v.f) if (!used.has(k) && k[0] !== '$') o.f.set(k, y);
          x = o;
        }
      } else x = pat.arr ? list[i] : v instanceof Obj ? v.f.get(it.key) : callMethod(this, v, it.key, null);
      if (x === undefined && it.def) x = this.ev(it.def, env, null, null);
      if (it.pat) this.unpack(env, it.pat, x, final);
      else env.vars.set(it.name, { v: x, set: true, final });
    });
  }
  private runBody(b: Node, env: Env, self: Obj | null, cls: Cls | null): unknown {
    try {
      for (const s of b.body) this.ex(s, env, self, cls);
    } catch (e) {
      if (e instanceof Return) return e.v;
      throw e;
    }
    return undefined;
  }
  choose<T extends { params: Param[] }>(all: T[], given: unknown[], name: string): T {
    const open = (m: T) =>
        this.java && Boolean(m.params[m.params.length - 1]?.more) && given.length >= m.params.length - 1,
      exact = all.filter((m) => m.params.length === given.length && !open(m)),
      va = exact.length ? undefined : all.find(open),
      args = va ? this.pack(va.params, given) : given;
    if (va) return va;
    const same = this.java ? exact : all;
    if (!same.length)
      this.fail(
        `${name} espera ${[...new Set(all.map((m) => m.params.length))].join(' o ')} ${all[0].params.length === 1 ? 'dato' : 'datos'} y recibió ${args.length}.`,
      );
    const scored = same
      .map((m) => {
        const s = m.params.map((p, i) => this.score(args[i], this.java ? p.type : undefined));
        return { m, s: s.includes(-1) ? Infinity : s.reduce((a, b) => a + b, 0) };
      })
      .sort((a, b) => a.s - b.s);
    if (scored[0].s === Infinity) {
      const m = scored[0].m,
        i = m.params.findIndex((p, k) => this.score(args[k], p.type) < 0);
      this.fail(`${name} espera ${m.params[i].type!.name} en ${m.params[i].name} y recibió ${this.typeName(args[i])}.`);
    }
    return scored[0].m;
  }
  invoke(m: Method, args: unknown[], self: Obj | null, cls: Cls | null): unknown {
    if (!m.body) this.fail(`${m.name} es abstracto: no tiene qué ejecutar.`);
    if (++this.depth > LIMIT.depth) {
      this.depth = 0;
      this.fail(`${m.name} se llama a sí mismo sin parar (StackOverflowError). Le falta un caso que termine.`);
    }
    const env = new Env(this.globals),
      back = this.line;
    try {
      this.bind(env, m.params, args);
      const go = () => this.runBody(m.body!, env, self, cls);
      if (m.mods.has('async')) return this.promise(go);
      const v = go(),
        t = m.type;
      if (this.java && t && t.name !== 'void') {
        if (v === undefined)
          this.fail(`${m.name} promete devolver ${t.name}, pero hay un camino que llega al final sin return.`, m.line);
        return this.fit(v, t);
      }
      if (this.java && t?.name === 'void' && v !== undefined)
        this.fail(`${m.name} es void: no devuelve nada, y aquí intenta hacerlo.`, m.line);
      return v;
    } finally {
      this.depth--;
      this.line = back;
    }
  }
  callOn(o: Obj, name: string, args: unknown[], from: Cls | null = o.def, start = o.cls): unknown {
    const all = this.lookup(start, name);
    if (!all.length) {
      const v = o.f.get(name);
      if (o.def?.node.comps?.some((c) => c.name === name) && !args.length) return v;
      if (!this.java && v !== undefined)
        return this.apply(v instanceof Fn ? new Fn(v.node, v.env, v.self ?? o, v.cls, v.native) : v, args);
    }
    if (!all.length) return callMethod(this, o, name, args);
    const near = all.filter((x) => x.m.params.length === args.length),
      pool = near.filter((x) => x.m.body).length ? near.filter((x) => x.m.body) : near.length ? near : all;
    const best = this.choose(
      pool.map((x) => ({ ...x, params: x.m.params })),
      args,
      name,
    );
    if (best.m.mods.has('private') && from !== best.c)
      this.fail(`${name}() es privado de ${best.c.name}: desde fuera no se puede usar.`);
    return this.invoke(best.m, args, o, best.c);
  }
  make(name: string, args: unknown[], from: Cls | null): unknown {
    const c = this.classes.get(name);
    if (!c) return construct(this, name, args);
    if (c.node.kind === 'interface') this.fail(`${name} es una interfaz: no se puede crear con new.`);
    if (c.node.mods.has('abstract')) this.fail(`${name} es abstracta: crea una de sus hijas.`);
    if (c.node.kind === 'enum') this.fail(`Los valores de ${name} ya existen: usa ${name}.${c.node.values![0]}.`);
    const o = new Obj(name, c);
    this.setup(o, c, args, from);
    return o;
  }
  private setup(o: Obj, c: Cls, args: unknown[], from: Cls | null) {
    const inits = c.node.methods.filter((m) => m.name === '<init>');
    const fields = () => {
      for (const f of c.node.fields)
        if (!f.mods.has('static')) {
          if (f.init || !o.f.has(f.name))
            o.f.set(
              f.name,
              this.fit(
                f.init ? this.ev(f.init, new Env(this.globals), o, c) : this.java ? this.zero(f.type) : undefined,
                f.init ? f.type : undefined,
                f.line,
              ),
            );
        }
    };
    const up = (a: unknown[]) => {
      const parent = c.ext ? this.classes.get(c.ext) : null;
      if (parent) this.setup(o, parent, a, c);
      else if (c.ext) {
        o.f.set('message', a[0] ?? null);
      }
    };
    if (c.node.comps) {
      this.choose([{ params: c.node.comps }], args, c.name);
      c.node.comps.forEach((p, i) => o.f.set(p.name, this.fit(args[i], p.type)));
      const compact = inits[0];
      if (compact) this.invoke(compact, args, o, c);
      return;
    }
    if (!inits.length) {
      if (this.java && args.length)
        this.fail(
          `${c.name} no tiene un constructor que reciba ${args.length} ${args.length === 1 ? 'dato' : 'datos'}.`,
        );
      up(this.java ? [] : args);
      fields();
      return;
    }
    const m = this.choose(inits, args, c.name);
    if (m.mods.has('private') && from !== c) this.fail(`El constructor de ${c.name} es privado.`);
    const env = new Env(this.globals);
    this.bind(env, m.params, args);
    const [first, ...rest] = m.body!.body as Node[],
      e = first?.k === 'expr' ? first.e : null,
      sup = e?.k === 'call' && (e.name === 'super' || e.fn?.name === 'super'),
      self = e?.k === 'call' && e.name === 'this';
    if (self) {
      this.setup(
        o,
        c,
        e.args.map((a: Node) => this.ev(a, env, o, c)),
        c,
      );
    } else {
      if (
        !sup &&
        this.java &&
        c.ext &&
        this.classes.get(c.ext)?.node.methods.some((x) => x.name === '<init>') &&
        !this.classes.get(c.ext)!.node.methods.some((x) => x.name === '<init>' && !x.params.length)
      )
        this.fail(
          `${c.ext} necesita datos para crearse: llama a super(...) en la primera línea del constructor.`,
          m.line,
        );
      up(sup ? e.args.map((a: Node) => this.ev(a, env, o, c)) : []);
      fields();
    }
    try {
      for (const s of sup || self ? rest : m.body!.body) this.ex(s, env, o, c);
    } catch (x) {
      if (!(x instanceof Return)) throw x;
    }
    if (this.java)
      for (const f of c.node.fields)
        if (f.mods.has('final') && !f.mods.has('static') && !f.init && !o.f.has(`$set:${f.name}`))
          this.fail(`El campo final ${f.name} se queda sin valor en el constructor.`, m.line);
  }

  ex(n: Node, env: Env, self: Obj | null, cls: Cls | null): void {
    this.tick(n);
    const ev = (x: Node) => this.ev(x, env, self, cls),
      inner = () => new Env(env),
      label = this.label,
      run = (b: Node, e = inner()) => this.ex(b, e, self, cls);
    const loop = (b: Node, e: Env) => {
      try {
        run(b, new Env(e));
      } catch (x) {
        if (x instanceof Break && (!x.label || x.label === label)) return false;
        if (!(x instanceof Continue) || (x.label && x.label !== label)) throw x;
      }
      return true;
    };
    this.label = '';
    switch (n.k) {
      case 'expr':
        ev(n.e);
        return;
      case 'block': {
        const e = inner();
        for (const s of n.body) this.ex(s, e, self, cls);
        return;
      }
      case 'let':
        for (const v of n.vars) {
          const val = v.init ? this.ev(v.init, env, self, cls) : undefined;
          if (v.pat) {
            this.unpack(env, v.pat, val, v.final);
            continue;
          }
          const known = this.java ? env.find(v.name) : env.vars.get(v.name);
          if (known && !known.host) this.fail(`Ya existe una variable llamada ${v.name}.`, n.line);
          if (this.java && v.init && val === undefined)
            this.fail('Ese método no devuelve nada (void), así que no hay qué guardar.', n.line);
          env.vars.set(v.name, {
            v: v.init ? this.fit(val, v.type, n.line) : undefined,
            type: v.type?.name === 'var' ? undefined : v.type,
            final: v.final,
            set: Boolean(v.init) || !this.java,
          });
        }
        return;
      case 'func':
        env.vars.set(n.name, { v: new Fn(n.fn, env, self, cls), set: true });
        return;
      case 'class':
        this.fail('Las clases van al principio, fuera de los métodos.', n.line);
        break;
      case 'if':
        if (this.bool(ev(n.test))) run(n.yes);
        else if (n.no) run(n.no);
        return;
      case 'while':
        while (this.bool(ev(n.test))) {
          this.tick(n);
          if (!loop(n.body, env)) break;
        }
        return;
      case 'do':
        do {
          this.tick(n);
          if (!loop(n.body, env)) break;
        } while (this.bool(ev(n.test)));
        return;
      case 'for': {
        const e = inner();
        if (n.first) this.ex(n.first, e, self, cls);
        while (!n.test || this.bool(this.ev(n.test, e, self, cls))) {
          this.tick(n);
          if (!loop(n.body, e)) break;
          for (const s of n.step) this.ev(s, e, self, cls);
        }
        return;
      }
      case 'each': {
        const src = ev(n.list),
          items = [...this.list(src)],
          size = src instanceof Coll ? src.a.length : 0;
        for (const x of items) {
          this.tick(n);
          if (this.java && src instanceof Coll && src.a.length !== size)
            this.toss('ConcurrentModificationException', null);
          const e = inner();
          if (n.pat) this.unpack(e, n.pat, x, false);
          else
            e.vars.set(n.name, { v: this.fit(x, n.t, n.line), type: n.t?.name === 'var' ? undefined : n.t, set: true });
          if (!loop(n.body, e)) break;
        }
        return;
      }
      case 'return':
        throw new Return(n.value ? ev(n.value) : undefined);
      case 'yield':
        throw new Yield(ev(n.value));
      case 'break':
        throw new Break(n.label);
      case 'continue':
        throw new Continue(n.label);
      case 'label':
        this.label = n.name;
        this.ex(n.body, env, self, cls);
        return;
      case 'throw': {
        const o = ev(n.value);
        if (o instanceof Obj && (this.isExc(o) || !this.java)) throw new Thrown(o, n.line);
        return this.java
          ? this.fail('Solo se pueden lanzar excepciones, con throw new …', n.line)
          : this.toss('Error', this.str(o));
      }
      case 'try':
        try {
          run(n.body);
        } catch (x) {
          if (!(x instanceof Thrown)) throw x;
          const c = n.catches.find((k: Node) => !k.types.length || k.types.some((t: string) => this.isA(x.obj.cls, t)));
          if (!c) throw x;
          const e = inner();
          if (c.name) e.vars.set(c.name, { v: x.obj, set: true });
          this.ex(c.body, e, self, cls);
        } finally {
          if (n.fin) run(n.fin);
        }
        return;
      default:
        this.fail('No entiendo esta línea.', n.line);
    }
  }

  private field(o: Obj, name: string, cls: Cls | null): boolean {
    // ¿existe y se puede tocar desde aquí?
    if (!o.f.has(name)) return false;
    if (!this.java) return true;
    for (let c: Cls | undefined = o.def ?? undefined; c; c = this.classes.get(c.ext ?? '')) {
      const f = c.node.fields.find((x) => x.name === name);
      if (f) {
        if (f.mods.has('private') && c !== cls)
          this.fail(`${name} es privado de ${c.name}: desde fuera no se puede tocar.`);
        return true;
      }
      if (c.node.comps?.some((x) => x.name === name)) {
        if (c !== cls) this.fail(`En un record se lee con ${name}(), con paréntesis.`);
        return true;
      }
    }
    return true;
  }
  private assign(l: Node, v: unknown, env: Env, self: Obj | null, cls: Cls | null): unknown {
    const line = l.line;
    if (l.k === 'id') {
      const x = env.find(l.name);
      if (x) {
        if (x.final && x.set)
          this.fail(
            this.java
              ? `${l.name} es final: ya no puede cambiar.`
              : `${l.name} es const: ya no puede cambiar. Usa let.`,
            line,
          );
        x.v = this.fit(v, x.type, line);
        x.set = true;
        return x.v;
      }
      if (self && this.field(self, l.name, cls)) return this.setField(self, l.name, v, line);
      for (let c: Cls | null | undefined = cls; c; c = this.classes.get(c.ext ?? ''))
        if (c.statics.has(l.name)) {
          const f = c.node.fields.find((q) => q.name === l.name)!;
          if (f?.mods.has('final')) this.fail(`${l.name} es final: ya no puede cambiar.`, line);
          const w = this.fit(v, f?.type, line);
          c.statics.set(l.name, w);
          return w;
        }
      return this.fail(`No existe ninguna variable llamada ${l.name}. ¿La declaraste antes?`, line);
    }
    if (l.k === 'dot') {
      if (l.e.k === 'id' && this.classes.has(l.e.name) && !env.find(l.e.name)) {
        const c = this.classes.get(l.e.name)!;
        c.statics.set(l.name, v);
        return v;
      }
      const o = this.ev(l.e, env, self, cls);
      if (o === null || o === undefined)
        this.java
          ? this.toss('NullPointerException', `${l.name} de algo que es null`)
          : this.toss('TypeError', `No se puede escribir «${l.name}» en ${o}`);
      if (!(o instanceof Obj))
        return this.fail(`${this.typeName(o)} no tiene un campo ${l.name} que se pueda cambiar.`, line);
      if (this.java && !this.field(o, l.name, cls)) this.fail(`${o.cls} no tiene un campo ${l.name}.`, line);
      return this.setField(o, l.name, v, line);
    }
    const a = this.ev(l.e, env, self, cls),
      i = this.ev(l.i, env, self, cls);
    if (a instanceof Arr) {
      const k = this.num(i);
      if (this.java && (k < 0 || k >= a.a.length))
        this.toss('ArrayIndexOutOfBoundsException', `Index ${k} out of bounds for length ${a.a.length}`);
      const w = this.fit(v, a.type, line);
      a.a[k] = w;
      return w;
    }
    if (!this.java && a instanceof Obj) {
      a.f.set(this.str(i), v);
      return v;
    }
    if (a === null) this.toss('NullPointerException', null);
    return this.fail('Los corchetes [ ] son para arreglos. En una lista usa get y set.', line);
  }
  private setField(o: Obj, name: string, v: unknown, line: number) {
    let t: TypeRef | undefined;
    if (this.java)
      for (let c: Cls | undefined = o.def ?? undefined; c; c = this.classes.get(c.ext ?? '')) {
        if (c.node.comps?.some((x) => x.name === name))
          this.fail(`Un record no cambia: crea otro con el valor nuevo.`, line);
        const f = c.node.fields.find((x) => x.name === name);
        if (f) {
          if (f.mods.has('final') && (f.init || o.f.has(`$set:${name}`)))
            this.fail(`${name} es final: ya no puede cambiar.`, line);
          t = f.type;
          if (f.mods.has('final')) o.f.set(`$set:${name}`, true);
          break;
        }
      }
    if (!this.java && o.f.get('$frozen'))
      this.toss('TypeError', `No se puede cambiar «${name}»: el objeto está congelado`);
    const w = this.fit(v, t, line);
    o.f.set(name, w);
    return w;
  }
  private op(op: string, a: unknown, b: unknown, line: number): unknown {
    if (op === '+' && (typeof a === 'string' || typeof b === 'string')) return this.str(a) + this.str(b);
    if (op === '==' || op === '===' || op === '!=' || op === '!==') {
      if (this.java && typeof a === 'string' && typeof b === 'string')
        this.fail('Para comparar textos usa .equals(). El == solo pregunta si son el mismo objeto.', line);
      const num = (x: unknown) => typeof x === 'number' || x instanceof Dbl || x instanceof Chr;
      if (this.java && a !== null && b !== null && num(a) !== num(b))
        this.fail(`No se puede comparar ${this.typeName(a)} con ${this.typeName(b)} usando ${op}.`, line);
      const loose = !this.java && op.length === 2,
        same =
          num(a) && num(b)
            ? this.num(a) === this.num(b)
            : a instanceof Obj && a.def?.node.kind === 'enum'
              ? a === b
              : loose
                ? (a ?? null) === (b ?? null) ||
                  (a !== null &&
                    b !== null &&
                    a !== undefined &&
                    b !== undefined &&
                    typeof a !== 'object' &&
                    typeof b !== 'object' &&
                    this.str(a) === this.str(b))
                : a === b;
      return op[0] === '!' ? !same : same;
    }
    if (!this.java && ['<', '>', '<=', '>='].includes(op) && typeof a === 'string' && typeof b === 'string')
      return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    if (typeof a === 'boolean' && typeof b === 'boolean' && ['&', '|', '^'].includes(op))
      return op === '&' ? a && b : op === '|' ? a || b : a !== b;
    if (this.java)
      for (const x of [a, b])
        if (
          typeof x === 'string' ||
          typeof x === 'boolean' ||
          (x !== null && typeof x === 'object' && !(x instanceof Dbl) && !(x instanceof Chr))
        )
          this.fail(`No se puede usar ${op} con ${this.typeName(x)}.`, line);
    const x = this.num(a),
      y = this.num(b),
      dbl = a instanceof Dbl || b instanceof Dbl,
      wrap = (n: number) => (this.java ? (dbl ? new Dbl(n) : Number.isSafeInteger(n) ? n : n | 0) : n);
    switch (op) {
      case '+':
        return wrap(x + y);
      case '-':
        return wrap(x - y);
      case '*':
        return wrap(x * y);
      case '/':
        if (this.java && !dbl) {
          if (y === 0) this.toss('ArithmeticException', '/ by zero', line);
          return Math.trunc(x / y);
        }
        return wrap(x / y);
      case '%':
        if (this.java && !dbl && y === 0) this.toss('ArithmeticException', '/ by zero', line);
        return wrap(x % y);
      case '**':
        return wrap(x ** y);
      case '&':
        return x & y;
      case '|':
        return x | y;
      case '^':
        return x ^ y;
      case '<<':
        return x << y;
      case '>>':
        return x >> y;
      case '>>>':
        return this.java ? (x >>> y) | 0 : x >>> y;
      case '<':
        return x < y;
      case '>':
        return x > y;
      case '<=':
        return x <= y;
      case '>=':
        return x >= y;
    }
    return this.fail(`No conozco la operación ${op}.`, line);
  }

  ev(n: Node, env: Env, self: Obj | null, cls: Cls | null): unknown {
    this.tick(n);
    const ev = (x: Node) => this.ev(x, env, self, cls);
    switch (n.k) {
      case 'lit':
        return n.dbl ? new Dbl(n.v) : n.v;
      case 'chr':
        return new Chr(n.v);
      case 'par':
        return ev(n.e);
      case 'tpl':
        return n.parts.map((p: string | Node) => (typeof p === 'string' ? p : this.str(ev(p)))).join('');
      case 'id':
        return this.name(n, env, self, cls);
      case 're':
        try {
          return new Re(new RegExp(n.v, n.flags));
        } catch {
          return this.fail('Esa expresión regular no es válida.', n.line);
        }
      case 'fn':
        return new Fn(n, env, self, cls);
      case 'array': {
        const items: unknown[] = [];
        for (const i of n.items)
          if (i.k === 'spread') items.push(...this.list(ev(i.e)));
          else items.push(this.fit(ev(i), n.type, n.line));
        return new Arr(items, n.type);
      }
      case 'newarr': {
        const mk = (d: number): unknown => {
          if (d === n.sizes.length) return this.zero(n.type);
          const s = this.num(ev(n.sizes[d]));
          if (s < 0) this.toss('NegativeArraySizeException', String(s));
          return new Arr(
            Array.from({ length: s }, () => mk(d + 1)),
            { ...n.type, dims: n.sizes.length - d - 1 },
          );
        };
        return mk(0);
      }
      case 'object': {
        const o = new Obj('Object', null);
        for (const p of n.props) {
          if (p.k === 'spread') {
            const s = ev(p.e);
            if (s instanceof Obj) for (const [k, v] of s.f) if (k[0] !== '$') o.f.set(k, v);
          } else o.f.set(p.key ? this.str(ev(p.key)) : p.name, ev(p.value));
        }
        return o;
      }
      case 'cond':
        return this.bool(ev(n.test)) ? ev(n.yes) : ev(n.no);
      case 'un': {
        const v = ev(n.e);
        if (n.op === '!') return !this.bool(v);
        if (n.op === '~') return ~this.num(v);
        const x = this.num(v);
        return v instanceof Dbl ? new Dbl(n.op === '-' ? -x : x) : n.op === '-' ? -x : x;
      }
      case 'typeof': {
        if (n.e.k === 'id' && !env.find(n.e.name)) return 'undefined';
        const v = ev(n.e);
        return v === undefined
          ? 'undefined'
          : typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
            ? typeof v
            : v instanceof Fn
              ? 'function'
              : 'object';
      }
      case 'await': {
        const v = ev(n.e);
        if (!(v instanceof PromiseV)) return v;
        if (v.wait)
          this.fail(
            'Esta respuesta tarda en llegar, y este tablero no puede detenerse a esperarla con await. Usa .then().',
            n.line,
          );
        if (v.err) throw v.err;
        return v.v;
      }
      case 'inc': {
        const v = ev(n.e),
          next = this.op(n.op[0], v, 1, n.line);
        this.assign(n.e, v instanceof Chr ? new Chr(String.fromCharCode(this.num(next))) : next, env, self, cls);
        return n.pre ? next : v;
      }
      case 'cast': {
        const v = ev(n.e),
          t = n.type.name;
        if (t === 'int' || t === 'long') return Math.trunc(this.num(v));
        if (t === 'double' || t === 'float') return new Dbl(this.num(v));
        if (t === 'char') return new Chr(String.fromCharCode(this.num(v)));
        if (v instanceof Obj && this.score(v, n.type) < 0) this.toss('ClassCastException', `${v.cls} no es ${t}`);
        return v;
      }
      case 'is': {
        const v = ev(n.e),
          ok =
            v !== null &&
            v !== undefined &&
            (this.java ? this.score(v, n.type) >= 0 : v instanceof Obj && this.isA(v.cls, n.type.name));
        if (ok && n.bind) env.vars.set(n.bind, { v, set: true });
        return ok;
      }
      case 'bin': {
        if (n.op === '&&') {
          const l = ev(n.l);
          return this.bool(l) ? (this.java ? this.bool(ev(n.r)) : ev(n.r)) : this.java ? false : l;
        }
        if (n.op === '||') {
          const l = ev(n.l);
          return this.bool(l) ? (this.java ? true : l) : this.java ? this.bool(ev(n.r)) : ev(n.r);
        }
        if (n.op === '??') return ev(n.l) ?? ev(n.r);
        if (n.op === 'in') {
          const o = ev(n.r);
          return o instanceof Obj && o.f.has(this.str(ev(n.l)));
        }
        const a = ev(n.l);
        return this.op(n.op, a, ev(n.r), n.line);
      }
      case 'assign': {
        if (n.op === '=') return this.assign(n.left, ev(n.right), env, self, cls);
        const old = ev(n.left);
        if (n.op === '??=') return old ?? this.assign(n.left, ev(n.right), env, self, cls);
        let v = this.op(n.op.slice(0, -1), old, ev(n.right), n.line);
        if (typeof old === 'number' && v instanceof Dbl) v = Math.trunc(v.n);
        return this.assign(n.left, v, env, self, cls);
      }
      case 'idx': {
        const a = ev(n.e),
          i = ev(n.i);
        if (a instanceof Arr) {
          if (!this.java && typeof i === 'string') return callMethod(this, a, i, null);
          const k = this.num(i);
          if (this.java && (k < 0 || k >= a.a.length))
            this.toss('ArrayIndexOutOfBoundsException', `Index ${k} out of bounds for length ${a.a.length}`);
          return a.a[k];
        }
        if ((a === null || a === undefined) && n.opt) return undefined;
        if (a === null || a === undefined)
          this.java ? this.toss('NullPointerException', null) : this.toss('TypeError', `No se puede leer de ${a}`);
        if (!this.java && a instanceof Obj) return a.f.get(this.str(i));
        if (!this.java && typeof a === 'string') return a[this.num(i)];
        return this.fail(
          a instanceof Coll
            ? 'Una lista se lee con get(i), no con corchetes.'
            : typeof a === 'string'
              ? 'Una letra de un texto se lee con charAt(i), no con corchetes.'
              : `${this.typeName(a)} no se lee con corchetes.`,
          n.line,
        );
      }
      case 'dot': {
        if (n.e.k === 'id' && !env.find(n.e.name) && !(self && self.f.has(n.e.name))) {
          const c = this.classes.get(n.e.name);
          if (c) {
            if (c.statics.has(n.name)) {
              const f = c.node.fields.find((x) => x.name === n.name);
              if (f?.mods.has('private') && c !== cls)
                this.fail(`${n.name} es privado de ${c.name}: desde fuera no se puede tocar.`, n.line);
              return c.statics.get(n.name);
            }
            this.fail(`${c.name} no tiene ${n.name}.`, n.line);
          }
          const s = staticField(this, n.e.name, n.name);
          if (s !== undefined) return s;
        }
        if (n.e.k === 'id' && n.e.name === 'super' && self) return self.f.get(n.name);
        const o = ev(n.e);
        if (o === null || o === undefined) {
          if (n.opt) return undefined;
          this.java
            ? this.toss('NullPointerException', `se pidió ${n.name} a algo que es null`, n.line)
            : this.toss('TypeError', `No se puede leer «${n.name}» de ${o}`, n.line);
        }
        if (o instanceof Arr && n.name === 'length') return o.a.length;
        if (o instanceof Obj) {
          if (this.field(o, n.name, cls)) return o.f.get(n.name);
          if (this.java) this.fail(`${o.cls} no tiene un campo ${n.name}.`, n.line);
          const get = this.lookup(o.cls, n.name)[0];
          if (get?.m.mods.has('get')) return this.invoke(get.m, [], o, get.c);
          return get
            ? new Fn({ k: 'fn', params: get.m.params, body: get.m.body, line: n.line }, this.globals, o, get.c)
            : undefined;
        }
        if (this.java)
          this.fail(
            n.name === 'length'
              ? `${this.typeName(o)} usa ${typeof o === 'string' ? 'length()' : 'size()'}, con paréntesis.`
              : `${this.typeName(o)} no tiene ${n.name}. ¿Faltan los paréntesis?`,
            n.line,
          );
        return callMethod(this, o, n.name, null);
      }
      case 'ref': {
        const name = n.name;
        if (n.e.k === 'id' && !env.find(n.e.name) && n.e.name !== 'this') {
          const cname = n.e.name;
          if (name === 'new')
            return new Fn(n, env, null, null, (...a) =>
              cname.endsWith('[]') ? new Arr([]) : this.make(cname, a, cls),
            );
          const c = this.classes.get(cname);
          return new Fn(n, env, null, null, (...a) => {
            if (c) {
              const st = this.lookup(cname, name).filter((x) => x.m.mods.has('static'));
              if (st.length) return this.invoke(st[0].m, a, null, c);
              return this.callOn(a[0] as Obj, name, a.slice(1));
            }
            const s = staticCall(this, cname, name, a);
            return s === NONE ? this.method(a[0], name, a.slice(1), cls) : s;
          });
        }
        const o = n.e.k === 'dot' && n.e.name === 'out' ? null : ev(n.e);
        return new Fn(n, env, null, null, (...a) => {
          if (!o) {
            this.print(this.str(a[0]) + '\n');
            return undefined;
          }
          return this.method(o, name, a, cls);
        });
      }
      case 'new':
        return this.make(n.name, n.args.map(ev), cls);
      case 'switch':
        return this.sw(n, env, self, cls);
      case 'call':
        return this.call(n, env, self, cls);
    }
    return this.fail('No entiendo esta parte.', n.line);
  }
  private name(n: Node, env: Env, self: Obj | null, cls: Cls | null): unknown {
    if (n.name === 'this') return self ?? this.fail('Aquí no hay un «this»: este método es static.', n.line);
    const v = env.find(n.name);
    if (v) {
      if (!v.set) this.fail(`${n.name} todavía no tiene un valor.`, n.line);
      return v.v;
    }
    if (self && this.java && this.field(self, n.name, cls)) return self.f.get(n.name);
    if (this.java)
      for (let c: Cls | null | undefined = cls; c; c = this.classes.get(c.ext ?? '')) {
        if (c.statics.has(n.name)) return c.statics.get(n.name);
        if (!self && c.node.fields.some((f) => f.name === n.name))
          this.fail(`${n.name} es de cada objeto; un método static no lo ve.`, n.line);
      }
    for (const f of this.funcs.get(n.name) ?? [])
      return new Fn({ k: 'fn', params: f.params, body: f.body, line: n.line }, this.globals, null, null);
    if (!this.java) {
      if (this.classes.has(n.name)) return new Host(n.name, {});
      if (['Object', 'Math', 'JSON', 'Number', 'String', 'Array', 'console', 'Promise', 'Boolean'].includes(n.name))
        return new Fn(n, env, null, null, (...a) =>
          n.name === 'Boolean' ? this.bool(a[0]) : n.name === 'Number' ? this.num(a[0]) : this.str(a[0]),
        );
      const g = jsGlobal(this, n.name);
      if (g) return g;
      if (n.name === 'NaN') return NaN;
      if (n.name === 'Infinity') return Infinity;
      return this.toss('ReferenceError', `${n.name} no existe`, n.line);
    }
    return this.fail(`No existe nada llamado ${n.name}. Revisa cómo lo escribiste.`, n.line);
  }
  private sw(n: Node, env: Env, self: Obj | null, cls: Cls | null): unknown {
    const v = this.ev(n.value, env, self, cls),
      e = new Env(env);
    const hit = (c: Node) =>
      c.tests?.some((t: Node) => {
        if (t.k === 'pat') {
          if (v === null || this.score(v, t.type) < 0) return false;
          e.vars.set(t.name, { v, set: true });
          return !t.when || this.bool(this.ev(t.when, e, self, cls));
        }
        if (t.k === 'id' && v instanceof Obj && v.def?.node.kind === 'enum') return v.f.get('$name') === t.name;
        return this.equals(this.ev(t, env, self, cls), v);
      });
    let i = n.cases.findIndex(hit);
    if (i < 0) i = n.cases.findIndex((c: Node) => !c.tests);
    if (i < 0) return undefined;
    try {
      if (n.cases[i].arrow) {
        this.ex(n.cases[i].body[0], e, self, cls);
        return undefined;
      }
      for (; i < n.cases.length; i++) for (const s of n.cases[i].body) this.ex(s, e, self, cls);
    } catch (x) {
      if (x instanceof Yield) return x.v;
      if (!(x instanceof Break)) throw x;
    }
    return undefined;
  }
  method(o: unknown, name: string, args: unknown[], cls: Cls | null): unknown {
    if (o === null || o === undefined)
      return this.java
        ? this.toss('NullPointerException', `se llamó a ${name}() sobre algo que es null`)
        : this.toss('TypeError', `No se puede llamar a «${name}» de ${o}`);
    if (o instanceof Obj) return this.callOn(o, name, args, cls);
    if (o instanceof Host && o.methods[name]) return o.methods[name](...args);
    if (
      o instanceof Fn &&
      this.java &&
      !['andThen', 'compose', 'negate', 'and', 'or', 'thenComparing', 'reversed'].includes(name)
    )
      return this.apply(o, args);
    return callMethod(this, o, name, args);
  }
  private call(n: Node, env: Env, self: Obj | null, cls: Cls | null): unknown {
    const args: unknown[] = [];
    for (const a of n.args)
      if (a.k === 'spread') args.push(...this.list(this.ev(a.e, env, self, cls)));
      else {
        const v = this.ev(a, env, self, cls);
        if (v === undefined && this.java)
          this.fail('Ese método no devuelve nada (void), así que no se puede usar como dato.', n.line);
        args.push(v);
      }
    this.line = n.line;
    if (n.fn) {
      if (n.fn.k === 'id' && n.fn.name === 'super')
        return this.fail('super(...) solo va en la primera línea del constructor.', n.line);
      if (n.fn.k === 'id' && n.fn.name === 'Error') return this.make('Error', args, cls);
      const f = this.ev(n.fn, env, self, cls);
      if (n.opt && (f === undefined || f === null)) return undefined;
      return this.apply(f, args);
    }
    if (!n.obj) {
      // Java: método propio, de la clase o suelto
      if (cls) {
        const all = this.lookup(self?.cls ?? cls.name, n.name),
          own = all.length ? all : this.lookup(cls.name, n.name);
        if (own.length) {
          const near = own.filter((x) => x.m.params.length === args.length),
            pool = near.filter((x) => x.m.body).length ? near.filter((x) => x.m.body) : near.length ? near : own,
            best = this.choose(
              pool.map((x) => ({ ...x, params: x.m.params })),
              args,
              n.name,
            );
          if (!best.m.mods.has('static') && !self)
            this.fail(`${n.name}() es de cada objeto; un método static no puede llamarlo sin uno.`, n.line);
          return this.invoke(best.m, args, best.m.mods.has('static') ? null : self, best.c);
        }
      }
      const f = this.funcs.get(n.name);
      if (f) return this.invoke(this.choose(f, args, n.name), args, null, null);
      const v = env.find(n.name);
      if (v?.v instanceof Fn) return this.apply(v.v, args);
      return this.fail(`No existe un método llamado ${n.name}().`, n.line);
    }
    if (n.obj.k === 'id' && n.obj.name === 'super' && self) {
      const up = (cls ?? self.def)!.ext;
      if (!up) this.fail('Esta clase no hereda de otra: no hay super.', n.line);
      return this.lookup(up!, n.name).length
        ? this.callOn(self, n.name, args, cls, up!)
        : callMethod(this, self, n.name, args);
    }
    if (n.obj.k === 'dot' && n.obj.e.k === 'id' && n.obj.e.name === 'System') {
      const s = args.length ? this.str(args[0]) : '';
      if (n.name === 'println') this.print(s + '\n');
      else if (n.name === 'print') this.print(s);
      else if (n.name === 'printf') this.print(String(staticCall(this, 'String', 'format', args)));
      else this.fail(`System.out no tiene ${n.name}. ¿Querías println?`, n.line);
      return undefined;
    }
    if (n.obj.k === 'id' && !env.find(n.obj.name) && !(self && self.f.has(n.obj.name)) && n.obj.name !== 'this') {
      const c = this.classes.get(n.obj.name),
        name = n.obj.name;
      if (c && !c.statics.has(name)) {
        const all = this.lookup(name, n.name).filter((x) => x.m.params.length === args.length || !this.java);
        if (!all.length) {
          if (n.name === 'values' && c.node.values) return new Arr(c.node.values.map((v) => c.statics.get(v)));
          if (n.name === 'valueOf' && c.node.values)
            return (
              c.statics.get(String(args[0])) ??
              this.toss('IllegalArgumentException', `No enum constant ${name}.${args[0]}`)
            );
          this.fail(`${name} no tiene un método ${n.name} con ${args.length} datos.`, n.line);
        }
        const best = this.choose(
          all.map((x) => ({ ...x, params: x.m.params })),
          args,
          n.name,
        );
        if (this.java && !best.m.mods.has('static'))
          this.fail(`${n.name}() no es static: primero crea un objeto con new ${name}(...).`, n.line);
        return this.invoke(best.m, args, null, best.c);
      }
      if (!cls?.statics.has(name)) {
        const s = staticCall(this, name, n.name, args);
        if (s !== NONE) return s;
      }
    }
    const o = this.ev(n.obj, env, self, cls);
    if ((o === null || o === undefined) && n.opt) return undefined;
    this.line = n.line;
    return this.method(o, n.name, args, cls);
  }
}
export const NONE = Symbol('sin método');

export type Outcome = {
  out: string;
  value: unknown;
  shown: string;
  error?: { message: string; line: number; thrown?: string };
};
/** Corre un código y, si se pide, evalúa una expresión después. Nunca lanza. */
export function execute(
  lang: Lang,
  src: string,
  call?: string,
  input: string[] = [],
  host: Record<string, unknown> = {},
  setup?: (m: Machine) => void,
): Outcome {
  const m = new Machine(lang, input, host);
  setup?.(m);
  try {
    m.load(src);
    let value = call ? m.eval(call) : undefined;
    if (value instanceof PromiseV) {
      if (value.err) throw value.err;
      value = value.v;
    }
    return {
      out: m.out,
      value,
      shown:
        call && value !== undefined
          ? value instanceof Arr
            ? `[${value.a.map((x) => m.str(x, true)).join(', ')}]`
            : m.str(value)
          : m.out.trimEnd(),
    };
  } catch (e) {
    if (e instanceof Thrown)
      return {
        out: m.out,
        value: undefined,
        shown: m.str(e.obj),
        error: { message: `Se lanzó ${m.str(e.obj)} y nadie la atrapó.`, line: e.line, thrown: e.obj.cls },
      };
    if (e instanceof CodeError)
      return { out: m.out, value: undefined, shown: '', error: { message: e.message, line: e.line } };
    if (e instanceof RangeError)
      return {
        out: m.out,
        value: undefined,
        shown: '',
        error: { message: 'Se llama a sí mismo sin parar. Le falta un caso que termine.', line: m.line },
      };
    if (e instanceof Error && e.constructor !== Error && !e.message)
      return {
        out: m.out,
        value: undefined,
        shown: '',
        error: { message: 'Hay un break, continue o return donde no va.', line: m.line },
      };
    throw e;
  }
}
