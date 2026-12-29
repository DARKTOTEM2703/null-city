// Métodos que ya vienen con el lenguaje: textos, listas, mapas, streams, fechas y sus parientes de JavaScript.
import {
  Arr,
  Chr,
  Coll,
  DateV,
  Dbl,
  Fn,
  MapV,
  NONE,
  Obj,
  Host,
  Opt,
  PromiseV,
  Re,
  Sb,
  Thrown,
  type Machine,
} from './run';

type A = unknown[];
export const nat = (f: (...a: A) => unknown) => new Fn({ k: 'fn', line: 0, params: [] }, null as never, null, null, f);
const none = (m: Machine, o: unknown, name: string): never => m.fail(`${m.typeName(o)} no tiene un método ${name}().`);
const date = (y: number, mo: number, d: number) => new DateV(new Date(Date.UTC(y, mo - 1, d)));

function parseNum(m: Machine, s: unknown, dbl = false) {
  const t = String(s);
  if (!(dbl ? /^\s*[+-]?(\d+\.?\d*|\.\d+)\s*$/ : /^[+-]?\d+$/).test(t))
    m.toss('NumberFormatException', `For input string: "${t}"`);
  return dbl ? new Dbl(Number(t)) : Number(t);
}
function format(m: Machine, a: A): string {
  let i = 1;
  return String(a[0]).replace(/%(-)?(0)?(\d+)?(?:\.(\d+))?([dsfnbc%])/g, (_, left, zero, width, prec, k) => {
    if (k === 'n') return '\n';
    if (k === '%') return '%';
    if (i >= a.length) m.toss('IllegalArgumentException', `A «${a[0]}» le faltan datos`);
    const v = a[i++];
    if (k === 'd' && typeof v !== 'number')
      m.toss('IllegalArgumentException', `%d espera un entero y llegó ${m.typeName(v)}`);
    if (k === 'f' && !(v instanceof Dbl))
      m.toss('IllegalArgumentException', `%f espera un decimal y llegó ${m.typeName(v)}`);
    const s = k === 'f' ? m.num(v).toFixed(prec ? Number(prec) : 6) : m.str(v),
      w = Number(width ?? 0);
    return left ? s.padEnd(w) : s.padStart(w, zero ? '0' : ' ');
  });
}
export function staticField(m: Machine, cls: string, name: string): unknown {
  if (cls === 'Integer') return name === 'MAX_VALUE' ? 2147483647 : name === 'MIN_VALUE' ? -2147483648 : undefined;
  if (cls === 'ChronoUnit' && ['DAYS', 'WEEKS', 'MONTHS', 'YEARS'].includes(name))
    return new Host('ChronoUnit', {
      between: (a, b) => {
        const x = (a as DateV).d,
          y = (b as DateV).d,
          days = Math.round((+y - +x) / 864e5);
        if (name === 'DAYS') return days;
        if (name === 'WEEKS') return Math.trunc(days / 7);
        let mo = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
        if (mo > 0 && y.getUTCDate() < x.getUTCDate()) mo--;
        if (mo < 0 && y.getUTCDate() > x.getUTCDate()) mo++;
        return name === 'MONTHS' ? mo : Math.trunc(mo / 12);
      },
    });
  if (cls === 'System' && name === 'in') return 'System.in';
  if (cls === 'Math' && name === 'PI') return m.java ? new Dbl(Math.PI) : Math.PI;
  return undefined;
}
const cmpBy = (m: Machine, f: unknown, cmp?: unknown) =>
  nat((a, b) => {
    const x = m.apply(f, [a]),
      y = m.apply(f, [b]);
    return cmp ? m.num(m.apply(cmp, [x, y])) : m.compare(x, y);
  });

export function staticCall(m: Machine, cls: string, name: string, a: A): unknown {
  if (cls === 'Math') {
    const d = m.java && a.some((x) => x instanceof Dbl),
      n = a.map((x) => m.num(x)),
      w = (v: number) => (d ? new Dbl(v) : v),
      dbl = (v: number) => (m.java ? new Dbl(v) : v);
    switch (name) {
      case 'max':
        return w(Math.max(...n));
      case 'min':
        return w(Math.min(...n));
      case 'abs':
        return w(Math.abs(n[0]));
      case 'round':
        return Math.round(n[0]);
      case 'pow':
        return dbl(n[0] ** n[1]);
      case 'sqrt':
        return dbl(Math.sqrt(n[0]));
      case 'floor':
        return dbl(Math.floor(n[0]));
      case 'ceil':
        return dbl(Math.ceil(n[0]));
      case 'trunc':
        return Math.trunc(n[0]);
      case 'floorMod':
        return ((n[0] % n[1]) + n[1]) % n[1];
    }
    return m.fail(`Math no tiene ${name}().`);
  }
  if (!m.java) return jsStatic(m, cls, name, a);
  switch (`${cls}.${name}`) {
    case 'Integer.parseInt':
    case 'Integer.valueOf':
    case 'Long.parseLong':
      return typeof a[0] === 'number' ? a[0] : parseNum(m, a[0]);
    case 'Double.parseDouble':
    case 'Double.valueOf':
      return parseNum(m, a[0], true);
    case 'Integer.toString':
    case 'String.valueOf':
    case 'Double.toString':
    case 'Character.toString':
      return m.str(a[0]);
    case 'Integer.compare':
    case 'Double.compare':
      return Math.sign(m.num(a[0]) - m.num(a[1]));
    case 'Integer.sum':
      return m.num(a[0]) + m.num(a[1]);
    case 'Integer.max':
      return Math.max(m.num(a[0]), m.num(a[1]));
    case 'Character.isDigit':
      return /\d/.test(m.str(a[0]));
    case 'Character.isLetter':
      return /\p{L}/u.test(m.str(a[0]));
    case 'Character.isUpperCase':
      return /\p{Lu}/u.test(m.str(a[0]));
    case 'Character.toUpperCase':
      return new Chr(m.str(a[0]).toUpperCase());
    case 'Character.toLowerCase':
      return new Chr(m.str(a[0]).toLowerCase());
    case 'String.format':
      return format(m, a);
    case 'String.join':
      return (a.length === 2 && typeof a[1] !== 'string' ? m.list(a[1]) : a.slice(1))
        .map((x) => m.str(x))
        .join(String(a[0]));
    case 'Arrays.toString':
      return a[0] === null
        ? 'null'
        : `[${m
            .list(a[0])
            .map((x) => m.str(x))
            .join(', ')}]`;
    case 'Arrays.asList':
      return new Coll('list', a[0] instanceof Arr ? a[0].a : a);
    case 'Arrays.stream':
      return new Coll('stream', [...m.list(a[0])]);
    case 'Arrays.sort':
      (a[0] as Arr).a.sort((x, y) => (a[1] ? m.num(m.apply(a[1], [x, y])) : m.compare(x, y)));
      return undefined;
    case 'Arrays.equals':
      return m.equals(a[0], a[1]);
    case 'Arrays.fill':
      (a[0] as Arr).a.fill(a[1]);
      return undefined;
    case 'Arrays.copyOf': {
      const s = a[0] as Arr,
        n = m.num(a[1]);
      return new Arr(
        Array.from({ length: n }, (_, i) => (i < s.a.length ? s.a[i] : m.zero(s.type))),
        s.type,
      );
    }
    case 'List.of':
    case 'List.copyOf':
    case 'Stream.of':
    case 'Set.of':
    case 'Set.copyOf': {
      const items = name === 'copyOf' ? m.list(a[0]) : a.length === 1 && a[0] instanceof Arr ? a[0].a : a;
      if (items.includes(null)) m.toss('NullPointerException', null);
      return new Coll(cls === 'Set' ? 'set' : cls === 'Stream' ? 'stream' : 'list', [...items], cls !== 'Stream');
    }
    case 'Map.of': {
      const x = new MapV();
      for (let i = 0; i < a.length; i += 2) x.m.set(m.key(a[i]), [a[i], a[i + 1]]);
      x.fixed = true;
      return x;
    }
    case 'Map.entry': {
      const e = new Obj('Entry', null);
      e.f.set('$k', a[0]);
      e.f.set('$v', a[1]);
      return e;
    }
    case 'Collections.sort':
      (a[0] as Coll).a.sort((x, y) => m.compare(x, y));
      return undefined;
    case 'Collections.reverse':
      (a[0] as Coll).a.reverse();
      return undefined;
    case 'Collections.emptyList':
      return new Coll('list', [], true);
    case 'Collections.unmodifiableList':
      return new Coll('list', (a[0] as Coll).a, true);
    case 'Collections.max':
      return m.list(a[0]).reduce((x, y) => (m.compare(x, y) >= 0 ? x : y));
    case 'Collections.min':
      return m.list(a[0]).reduce((x, y) => (m.compare(x, y) <= 0 ? x : y));
    case 'Collections.reverseOrder':
      return nat((x, y) => m.compare(y, x));
    case 'Optional.of':
      if (a[0] === null) m.toss('NullPointerException', null);
      return new Opt(a[0]);
    case 'Optional.ofNullable':
      return new Opt(a[0]);
    case 'Optional.empty':
      return new Opt(null);
    case 'Objects.equals':
      return m.equals(a[0], a[1]);
    case 'Objects.isNull':
      return a[0] === null;
    case 'Objects.nonNull':
      return a[0] !== null;
    case 'Objects.hash':
      return a
        .map((x) => m.key(x))
        .join()
        .split('')
        .reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    case 'Objects.requireNonNull':
      if (a[0] === null) m.toss('NullPointerException', a[1] === undefined ? null : m.str(a[1]));
      return a[0];
    case 'Comparator.comparing':
    case 'Comparator.comparingInt':
    case 'Comparator.comparingDouble':
      return cmpBy(m, a[0], a[1]);
    case 'Comparator.naturalOrder':
      return nat((x, y) => m.compare(x, y));
    case 'Comparator.reverseOrder':
      return nat((x, y) => m.compare(y, x));
    case 'IntStream.range':
    case 'IntStream.rangeClosed': {
      const from = m.num(a[0]),
        to = m.num(a[1]) + (name === 'range' ? 0 : 1);
      if (to - from > 20000) m.fail('Son demasiados números para este tablero.');
      return new Coll(
        'stream',
        Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i),
      );
    }
    case 'Function.identity':
      return nat((x) => x);
    case 'LocalDate.of':
      return date(m.num(a[0]), m.num(a[1]), m.num(a[2]));
    case 'LocalDate.parse': {
      const g = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(a[0]));
      if (!g) m.toss('DateTimeParseException', `No entiendo la fecha «${a[0]}»`);
      return date(+g![1], +g![2], +g![3]);
    }
  }
  if (cls === 'Collectors') return nat((list) => collect(m, name, a, list as unknown[]));
  if (cls === 'ChronoUnit') return m.fail('Escribe ChronoUnit.DAYS.between(a, b).');
  return [
    'Integer',
    'String',
    'Arrays',
    'List',
    'Set',
    'Map',
    'Collections',
    'Optional',
    'Objects',
    'Comparator',
    'LocalDate',
    'Character',
    'Double',
  ].includes(cls) &&
    ![
      'length',
      'toUpperCase',
      'toLowerCase',
      'trim',
      'isBlank',
      'isEmpty',
      'intValue',
      'doubleValue',
      'compareTo',
      'equals',
      'size',
      'getKey',
      'getValue',
      'contains',
      'startsWith',
      'isBefore',
      'getYear',
      'getMonthValue',
      'stream',
      'strip',
      'concat',
    ].includes(name)
    ? m.fail(`${cls} no tiene ${name}().`)
    : NONE;
}
function collect(m: Machine, name: string, a: A, list: unknown[]): unknown {
  const down = (f: unknown, items: unknown[]) => m.apply(f, [items]);
  switch (name) {
    case 'toList':
      return new Coll('list', [...list]);
    case 'toSet': {
      const s = new Coll('set', []);
      for (const x of list) add(m, s, x);
      return s;
    }
    case 'joining':
      return (
        (a[1] !== undefined ? String(a[1]) : '') +
        list.map((x) => m.str(x)).join(a[0] === undefined ? '' : String(a[0])) +
        (a[2] !== undefined ? String(a[2]) : '')
      );
    case 'counting':
      return list.length;
    case 'summingInt':
      return list.reduce<number>((s, x) => s + m.num(m.apply(a[0], [x])), 0);
    case 'averagingInt':
    case 'averagingDouble':
      return new Dbl(list.length ? list.reduce<number>((s, x) => s + m.num(m.apply(a[0], [x])), 0) / list.length : 0);
    case 'mapping':
      return down(
        a[1],
        list.map((x) => m.apply(a[0], [x])),
      );
    case 'groupingBy':
    case 'partitioningBy': {
      const g = new Map<string, [unknown, unknown[]]>(),
        factory = a.length === 3 ? m.apply(a[1], []) : null;
      if (name === 'partitioningBy') for (const b of [false, true]) g.set(m.key(b), [b, []]);
      for (const x of list) {
        const k = m.apply(a[0], [x]),
          id = m.key(k);
        if (!g.has(id)) g.set(id, [k, []]);
        g.get(id)![1].push(x);
      }
      const out = factory instanceof MapV ? factory : new MapV(),
        f = a.length === 3 ? a[2] : a[1];
      for (const [id, [k, xs]] of g) out.m.set(id, [k, f ? down(f, xs) : new Coll('list', xs)]);
      return out;
    }
    case 'toMap': {
      const out = new MapV();
      for (const x of list) {
        const k = m.apply(a[0], [x]),
          id = m.key(k),
          v = m.apply(a[1], [x]);
        if (out.m.has(id) && !a[2]) m.toss('IllegalStateException', `Duplicate key ${m.str(k)}`);
        out.m.set(id, [k, out.m.has(id) ? m.apply(a[2], [out.m.get(id)![1], v]) : v]);
      }
      return out;
    }
  }
  return m.fail(`Collectors no tiene ${name}().`);
}
const joiner = (o: Obj) => {
  const [sep, pre = '', post = ''] = o.f.get('$j') as string[];
  return pre + (o.f.get('$a') as string[]).join(sep) + post;
};
const add = (m: Machine, c: Coll, v: unknown): boolean => {
  if (c.kind === 'set' && c.a.some((x) => m.equals(x, v))) return false;
  c.a.push(v);
  return true;
};

export function construct(m: Machine, name: string, a: A): unknown {
  if (!m.java) {
    if (name === 'Map') {
      const x = new MapV();
      if (a[0])
        for (const e of m.list(a[0])) {
          const [k, v] = m.list(e);
          x.m.set(m.key(k), [k, v]);
        }
      return x;
    }
    if (name === 'Set') {
      const s = new Coll('set', []);
      if (a[0]) for (const x of m.list(a[0])) add(m, s, x);
      return s;
    }
    if (name === 'URLSearchParams') {
      const x = new MapV();
      for (const [k, v] of new URLSearchParams(a[0] === undefined || a[0] === null ? '' : m.str(a[0])))
        x.m.set(m.key(k), [k, v]);
      return x;
    }
    if (name === 'RegExp') return new Re(new RegExp(m.str(a[0]), a[1] === undefined ? '' : m.str(a[1])));
    if (name === 'Array')
      return new Arr(
        a.length === 1 && typeof a[0] === 'number'
          ? Array.from({ length: Math.min(20000, a[0]) }, () => undefined)
          : [...a],
      );
    if (name === 'Promise') {
      let r = new PromiseV(undefined);
      m.apply(a[0], [
        nat((v) => {
          r = v instanceof PromiseV ? v : new PromiseV(v);
          return undefined;
        }),
        nat((e) => {
          r = new PromiseV(undefined, new Thrown(e instanceof Obj ? e : error('Error', m.str(e))));
          return undefined;
        }),
      ]);
      return r;
    }
    if (/Error$/.test(name)) return error(name, a[0] === undefined ? '' : m.str(a[0]));
    return m.toss('ReferenceError', `${name} no existe`);
  }
  const from = a[0] instanceof Coll ? a[0].a : [];
  switch (name) {
    case 'ArrayList':
    case 'LinkedList':
      return new Coll('list', [...from], false, name === 'LinkedList' ? name : undefined);
    case 'HashSet':
    case 'LinkedHashSet':
    case 'TreeSet': {
      const s = new Coll('set', [], false, name === 'TreeSet' ? 'sorted' : undefined);
      for (const x of from) add(m, s, x);
      return s;
    }
    case 'ArrayDeque':
    case 'Stack':
      return new Coll('deque', [...from], false, name);
    case 'PriorityQueue':
      return new Coll('pq', [...from], false, a[0] instanceof Fn ? a[0] : undefined);
    case 'HashMap':
    case 'LinkedHashMap':
    case 'TreeMap': {
      const x = new MapV(name === 'TreeMap');
      if (a[0] instanceof MapV) for (const [k, v] of a[0].m) x.m.set(k, [...v] as [unknown, unknown]);
      return x;
    }
    case 'StringJoiner': {
      const j = new Obj('StringJoiner', null);
      j.f.set(
        '$j',
        a.map((x) => m.str(x)),
      );
      j.f.set('$a', []);
      return j;
    }
    case 'StringBuilder':
      return new Sb(a[0] === undefined || typeof a[0] === 'number' ? '' : m.str(a[0]));
    case 'Scanner':
      return new Obj('Scanner', null);
    case 'Object':
      return new Obj('Object', null);
    case 'String':
      return a[0] ?? '';
  }
  if (/Exception$|^Error$/.test(name))
    return error(name, a[0] === undefined ? null : a[0] instanceof Obj ? m.str(a[0]) : m.str(a[0]));
  if (['List', 'Map', 'Set', 'Queue', 'Deque'].includes(name))
    return m.fail(
      `${name} es una interfaz: crea ${{ List: 'un ArrayList', Map: 'un HashMap', Set: 'un HashSet', Queue: 'un ArrayDeque', Deque: 'un ArrayDeque' }[name]}.`,
    );
  return m.fail(`No existe la clase ${name}.`);
}
const error = (cls: string, msg: string | null) => {
  const o = new Obj(cls, null);
  o.f.set('message', msg);
  if (cls !== 'Exception' && msg !== null) o.f.set('name', cls);
  return o;
};
const mustChange = (m: Machine, c: { fixed: boolean }) => {
  if (c.fixed) m.toss('UnsupportedOperationException', null);
};
const bound = (m: Machine, c: Coll, i: number, top = c.a.length) => {
  if (i < 0 || i >= top) m.toss('IndexOutOfBoundsException', `Index ${i} out of bounds for length ${c.a.length}`);
};

export function callMethod(m: Machine, o: unknown, name: string, args: A | null): unknown {
  if (!m.java) return jsMethod(m, o, name, args);
  const a = args ?? [],
    n = (i: number) => m.num(a[i]),
    f = (g: unknown, ...x: A) => m.apply(g, x);
  if (name === 'equals') return m.equals(o, a[0]);
  if (name === 'hashCode')
    return m
      .key(o)
      .split('')
      .reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);
  if (name === 'toString') return o instanceof Obj && o.cls === 'StringJoiner' ? joiner(o) : m.str(o);
  if (name === 'compareTo') return m.compare(o, a[0]);
  if (typeof o === 'string') {
    const idx = (i: number, top: number) => {
      if (i < 0 || i > top)
        m.toss('StringIndexOutOfBoundsException', `Index ${i} out of bounds for length ${o.length}`);
      return i;
    };
    switch (name) {
      case 'length':
        return o.length;
      case 'charAt':
        return new Chr(o[idx(n(0), o.length - 1)]);
      case 'isEmpty':
        return !o.length;
      case 'isBlank':
        return !o.trim();
      case 'toUpperCase':
        return o.toUpperCase();
      case 'toLowerCase':
        return o.toLowerCase();
      case 'trim':
      case 'strip':
        return o.trim();
      case 'equalsIgnoreCase':
        return a[0] !== null && o.toLowerCase() === String(a[0]).toLowerCase();
      case 'contains':
        return o.includes(m.str(a[0]));
      case 'startsWith':
        return o.startsWith(m.str(a[0]));
      case 'endsWith':
        return o.endsWith(m.str(a[0]));
      case 'indexOf':
        return o.indexOf(m.str(a[0]));
      case 'lastIndexOf':
        return o.lastIndexOf(m.str(a[0]));
      case 'concat':
        return o + m.str(a[0]);
      case 'repeat':
        return o.repeat(Math.min(5000, n(0)));
      case 'substring':
        return o.slice(idx(n(0), o.length), a.length > 1 ? idx(n(1), o.length) : undefined);
      case 'replace':
        return o.split(m.str(a[0])).join(m.str(a[1]));
      case 'replaceAll':
        return o.replace(new RegExp(String(a[0]), 'gu'), String(a[1]));
      case 'matches':
        return new RegExp(`^(?:${a[0]})$`, 'u').test(o);
      case 'split': {
        const r = o.split(new RegExp(String(a[0]), 'u'));
        while (r.length > 1 && !r[r.length - 1]) r.pop();
        return new Arr(r, { name: 'String', dims: 0, args: [] });
      }
      case 'toCharArray':
        return new Arr(
          [...o].map((c) => new Chr(c)),
          { name: 'char', dims: 0, args: [] },
        );
      case 'chars':
        return new Coll(
          'stream',
          [...o].map((c) => c.charCodeAt(0)),
        );
      case 'formatted':
        return format(m, [o, ...a]);
      case 'lines':
        return new Coll('stream', o.split('\n'));
    }
    return none(m, o, name);
  }
  if (o instanceof Sb)
    switch (name) {
      case 'append':
        o.s += m.str(a[0]);
        return o;
      case 'reverse':
        o.s = [...o.s].reverse().join('');
        return o;
      case 'length':
        return o.s.length;
      case 'insert':
        o.s = o.s.slice(0, n(0)) + m.str(a[1]) + o.s.slice(n(0));
        return o;
      case 'setLength':
        o.s = o.s.slice(0, n(0));
        return undefined;
      case 'deleteCharAt':
        o.s = o.s.slice(0, n(0)) + o.s.slice(n(0) + 1);
        return o;
      case 'charAt':
        return new Chr(o.s[n(0)]);
      case 'isEmpty':
        return !o.s;
    }
  if (o instanceof Arr && name === 'clone') return new Arr([...o.a], o.type);
  if (o instanceof Coll) return o.kind === 'stream' ? stream(m, o, name, a) : coll(m, o, name, a);
  if (o instanceof MapV) {
    const k = () => m.key(a[0]),
      has = () => o.m.get(k()),
      put = (v: unknown) => {
        mustChange(m, o);
        o.m.set(k(), [has()?.[0] ?? a[0], v]);
      };
    switch (name) {
      case 'put': {
        const old = has()?.[1] ?? null;
        put(a[1]);
        return old;
      }
      case 'get':
        return has()?.[1] ?? null;
      case 'getOrDefault':
        return has() ? has()![1] : a[1];
      case 'containsKey':
        return Boolean(has());
      case 'containsValue':
        return [...o.m.values()].some(([, v]) => m.equals(v, a[0]));
      case 'size':
        return o.m.size;
      case 'isEmpty':
        return !o.m.size;
      case 'clear':
        mustChange(m, o);
        o.m.clear();
        return undefined;
      case 'remove': {
        mustChange(m, o);
        const old = has()?.[1] ?? null;
        o.m.delete(k());
        return old;
      }
      case 'putIfAbsent': {
        const old = has()?.[1] ?? null;
        if (old === null) put(a[1]);
        return old;
      }
      case 'merge': {
        const old = has()?.[1] ?? null,
          v = old === null ? a[1] : f(a[2], old, a[1]);
        put(v);
        return v;
      }
      case 'computeIfAbsent': {
        if (!has()) put(f(a[1], a[0]));
        return has()![1];
      }
      case 'compute': {
        const v = f(a[1], a[0], has()?.[1] ?? null);
        if (v === null) {
          mustChange(m, o);
          o.m.delete(k());
        } else put(v);
        return v;
      }
      case 'computeIfPresent': {
        if (has()) put(f(a[1], a[0], has()![1]));
        return has()?.[1] ?? null;
      }
      case 'keySet':
        return new Coll(
          'set',
          m.entries(o).map(([x]) => x),
        );
      case 'values':
        return new Coll(
          'list',
          m.entries(o).map(([, v]) => v),
        );
      case 'entrySet':
        return new Coll(
          'set',
          m.entries(o).map(([x, v]) => {
            const e = new Obj('Entry', null);
            e.f.set('$k', x);
            e.f.set('$v', v);
            return e;
          }),
        );
      case 'forEach':
        for (const [x, v] of m.entries(o)) f(a[0], x, v);
        return undefined;
    }
    return none(m, o, name);
  }
  if (o instanceof Opt) {
    const v = o.v,
      yes = v !== null;
    switch (name) {
      case 'isPresent':
        return yes;
      case 'isEmpty':
        return !yes;
      case 'get':
      case 'orElseThrow':
      case 'getAsInt':
      case 'getAsDouble':
        if (yes) return v;
        if (a[0]) throw new Thrown(f(a[0]) as Obj, m.line);
        return m.toss('NoSuchElementException', 'No value present');
      case 'orElse':
        return yes ? v : a[0];
      case 'orElseGet':
        return yes ? v : f(a[0]);
      case 'map':
        return yes ? new Opt(f(a[0], v)) : o;
      case 'flatMap':
        return yes ? f(a[0], v) : o;
      case 'filter':
        return yes && m.bool(f(a[0], v)) ? o : new Opt(null);
      case 'ifPresent':
        if (yes) f(a[0], v);
        return undefined;
      case 'ifPresentOrElse':
        if (yes) f(a[0], v);
        else f(a[1]);
        return undefined;
    }
    return none(m, o, name);
  }
  if (o instanceof DateV) {
    const d = o.d,
      y = d.getUTCFullYear(),
      mo = d.getUTCMonth() + 1,
      day = d.getUTCDate();
    switch (name) {
      case 'plusDays':
        return date(y, mo, day + n(0));
      case 'minusDays':
        return date(y, mo, day - n(0));
      case 'plusWeeks':
        return date(y, mo, day + 7 * n(0));
      case 'plusMonths': {
        const last = new Date(Date.UTC(y, mo - 1 + n(0) + 1, 0)).getUTCDate();
        return date(y, mo + n(0), Math.min(day, last));
      }
      case 'plusYears':
        return date(y + n(0), mo, day);
      case 'isBefore':
        return +d < +(a[0] as DateV).d;
      case 'isAfter':
        return +d > +(a[0] as DateV).d;
      case 'isEqual':
        return +d === +(a[0] as DateV).d;
      case 'getYear':
        return y;
      case 'getMonthValue':
        return mo;
      case 'getDayOfMonth':
        return day;
      case 'toEpochDay':
        return Math.round(+d / 864e5);
      case 'lengthOfMonth':
        return new Date(Date.UTC(y, mo, 0)).getUTCDate();
    }
    return none(m, o, name);
  }
  if (o instanceof Fn)
    switch (name) {
      case 'andThen':
        return nat((...x) => {
          const r = f(o, ...x);
          return r === undefined ? f(a[0], ...x) : f(a[0], r);
        });
      case 'compose':
        return nat((x) => f(o, f(a[0], x)));
      case 'negate':
        return nat((...x) => !f(o, ...x));
      case 'and':
        return nat((...x) => Boolean(f(o, ...x)) && f(a[0], ...x));
      case 'or':
        return nat((...x) => Boolean(f(o, ...x)) || f(a[0], ...x));
      case 'reversed':
        return nat((x, y) => m.num(f(o, y, x)));
      case 'thenComparing':
        return nat((x, y) => m.num(f(o, x, y)) || m.num(f(cmpBy(m, a[0]), x, y)));
    }
  if (o instanceof Obj) {
    if (o.cls === 'Iterator') {
      const all = o.f.get('$a') as unknown[],
        i = o.f.get('$i') as number;
      if (name === 'hasNext') return i < all.length;
      if (name === 'next') {
        if (i >= all.length) m.toss('NoSuchElementException', null);
        o.f.set('$i', i + 1);
        return all[i];
      }
      if (name === 'remove') {
        const from = o.f.get('$of') as Coll;
        mustChange(m, from);
        from.a.splice(
          from.a.findIndex((x) => m.equals(x, all[i - 1])),
          1,
        );
        return undefined;
      }
    }
    if (o.cls === 'StringJoiner') {
      if (name === 'add') {
        (o.f.get('$a') as string[]).push(m.str(a[0]));
        return o;
      }
      if (name === 'length') return joiner(o).length;
    }
    if (o.cls === 'Entry') {
      if (name === 'getKey') return o.f.get('$k');
      if (name === 'getValue') return o.f.get('$v');
    }
    if (o.cls === 'Scanner') {
      const need = () => {
        if (!m.input.length) m.toss('NoSuchElementException', 'No line found');
      };
      const word = () => {
        while (m.input.length && !m.input[0].trim()) m.input.shift();
        need();
        const [, w, rest] = /^\s*(\S+)([^]*)$/.exec(m.input[0])!;
        m.input[0] = rest;
        return w;
      };
      switch (name) {
        case 'nextLine':
          need();
          return m.input.shift()!.replace(/^ /, '');
        case 'next':
          return word();
        case 'nextInt': {
          const w = word();
          if (!/^[+-]?\d+$/.test(w)) m.toss('InputMismatchException', `Se esperaba un entero y llegó "${w}"`);
          return Number(w);
        }
        case 'nextDouble':
          return new Dbl(Number(word()));
        case 'hasNextInt':
          return /^\s*[+-]?\d+(\s|$)/.test(m.input.find((l) => l.trim()) ?? '');
        case 'hasNext':
          return m.input.some((l) => l.trim());
        case 'hasNextLine':
          return m.input.length > 0;
        case 'close':
          return undefined;
      }
    }
    if (m.isExc(o)) {
      if (name === 'getMessage') return o.f.get('message') ?? null;
      if (name === 'printStackTrace') return undefined;
    }
    if (o.def?.node.kind === 'enum') {
      if (name === 'name') return o.f.get('$name');
      if (name === 'ordinal') return o.def.node.values!.indexOf(String(o.f.get('$name')));
    }
    if (name === 'getClass') {
      const c = new Obj('Class', null);
      c.f.set('$c', o.cls);
      return c;
    }
    if (o.cls === 'Class' && name === 'getSimpleName') return o.f.get('$c');
  }
  if (typeof o === 'number' || o instanceof Dbl) {
    if (name === 'intValue') return Math.trunc(m.num(o));
    if (name === 'doubleValue') return new Dbl(m.num(o));
  }
  return none(m, o, name);
}
function coll(m: Machine, o: Coll, name: string, a: A): unknown {
  const L = o.a,
    n = (i: number) => m.num(a[i]),
    f = (g: unknown, ...x: A) => m.apply(g, x),
    find = (v: unknown) => L.findIndex((x) => m.equals(x, v)),
    change = () => mustChange(m, o),
    empty = (cls = 'NoSuchElementException') => {
      if (!L.length) m.toss(cls, null);
    };
  switch (name) {
    case 'iterator':
    case 'listIterator': {
      const it = new Obj('Iterator', null);
      it.f.set('$a', [...m.list(o)]);
      it.f.set('$i', 0);
      it.f.set('$of', o);
      return it;
    }
    case 'size':
      return L.length;
    case 'isEmpty':
    case 'empty':
      return !L.length;
    case 'contains':
      return find(a[0]) >= 0;
    case 'clear':
      change();
      L.length = 0;
      return undefined;
    case 'stream':
      return new Coll('stream', [...m.list(o)]);
    case 'forEach':
      for (const x of m.list(o)) f(a[0], x);
      return undefined;
    case 'removeIf': {
      change();
      const keep = L.filter((x) => !m.bool(f(a[0], x))),
        did = keep.length < L.length;
      L.splice(0, L.length, ...keep);
      return did;
    }
    case 'addAll':
      change();
      for (const x of m.list(a[0])) add(m, o, x);
      return true;
    case 'containsAll':
      return m.list(a[0]).every((x) => find(x) >= 0);
    case 'toArray':
      return new Arr([...L]);
    case 'retainAll': {
      const k = m.list(a[0]),
        keep = L.filter((x) => k.some((y) => m.equals(x, y)));
      L.splice(0, L.length, ...keep);
      return true;
    }
  }
  if (o.kind === 'list')
    switch (name) {
      case 'add':
        change();
        if (a.length === 2) {
          bound(m, o, n(0), L.length + 1);
          L.splice(n(0), 0, a[1]);
          return undefined;
        }
        L.push(a[0]);
        return true;
      case 'get':
        bound(m, o, n(0));
        return L[n(0)];
      case 'set': {
        change();
        bound(m, o, n(0));
        const old = L[n(0)];
        L[n(0)] = a[1];
        return old;
      }
      case 'remove': {
        change();
        if (typeof a[0] === 'number') {
          bound(m, o, n(0));
          return L.splice(n(0), 1)[0];
        }
        const i = find(a[0]);
        if (i >= 0) L.splice(i, 1);
        return i >= 0;
      }
      case 'indexOf':
        return find(a[0]);
      case 'sort':
        change();
        L.sort((x, y) => (a[0] ? m.num(f(a[0], x, y)) : m.compare(x, y)));
        return undefined;
      case 'subList':
        return new Coll('list', L.slice(n(0), n(1)));
      case 'getFirst':
        empty();
        return L[0];
      case 'getLast':
        empty();
        return L[L.length - 1];
      case 'reversed':
        return new Coll('list', [...L].reverse());
      case 'replaceAll':
        change();
        L.forEach((x, i) => {
          L[i] = f(a[0], x);
        });
        return undefined;
    }
  if (o.kind === 'list' && o.cmp === 'LinkedList') {
    const q = coll(m, new Coll('deque', L), name, a);
    return q;
  }
  if (o.kind === 'set')
    switch (name) {
      case 'add':
        change();
        return add(m, o, a[0]);
      case 'remove': {
        change();
        const i = find(a[0]);
        if (i >= 0) L.splice(i, 1);
        return i >= 0;
      }
      case 'first':
        empty();
        return m.list(o)[0];
      case 'last':
        empty();
        return m.list(o)[L.length - 1];
    }
  if (o.kind === 'deque') {
    const top = o.cmp === 'Stack'; // Stack guarda la cima al final; ArrayDeque, al frente
    switch (name) {
      case 'push':
        top ? L.push(a[0]) : L.unshift(a[0]);
        return a[0];
      case 'pop':
        empty(top ? 'EmptyStackException' : 'NoSuchElementException');
        return top ? L.pop() : L.shift();
      case 'peek':
        if (!L.length) {
          if (top) empty('EmptyStackException');
          return null;
        }
        return top ? L[L.length - 1] : L[0];
      case 'offer':
      case 'add':
      case 'addLast':
      case 'offerLast':
        L.push(a[0]);
        return true;
      case 'addFirst':
      case 'offerFirst':
        L.unshift(a[0]);
        return undefined;
      case 'poll':
      case 'pollFirst':
        return L.length ? L.shift() : null;
      case 'pollLast':
        return L.length ? L.pop() : null;
      case 'remove':
      case 'removeFirst':
        empty();
        return L.shift();
      case 'removeLast':
        empty();
        return L.pop();
      case 'peekFirst':
      case 'getFirst':
        return L[0] ?? null;
      case 'peekLast':
      case 'getLast':
        return L[L.length - 1] ?? null;
      case 'element':
        empty();
        return L[0];
    }
  }
  if (o.kind === 'pq') {
    const best = () =>
      L.reduce<number>((b, x, i) => ((o.cmp ? m.num(f(o.cmp, x, L[b])) : m.compare(x, L[b])) < 0 ? i : b), 0);
    switch (name) {
      case 'add':
      case 'offer':
        L.push(a[0]);
        return true;
      case 'poll':
        return L.length ? L.splice(best(), 1)[0] : null;
      case 'remove':
        empty();
        return L.splice(best(), 1)[0];
      case 'peek':
        return L.length ? L[best()] : null;
    }
  }
  return none(m, o, name);
}
function stream(m: Machine, o: Coll, name: string, a: A): unknown {
  const L = o.a,
    f = (g: unknown, ...x: A) => m.apply(g, x),
    S = (x: unknown[]) => new Coll('stream', x),
    sum = () => {
      const s = L.reduce<number>((t, x) => t + m.num(x), 0);
      return L.some((x) => x instanceof Dbl) || o.cmp === 'double' ? new Dbl(s) : s;
    };
  switch (name) {
    case 'filter':
      return S(L.filter((x) => m.bool(f(a[0], x))));
    case 'map':
    case 'mapToInt':
    case 'mapToObj':
      return S(L.map((x) => f(a[0], x)));
    case 'mapToDouble': {
      const s = S(
        L.map((x) => {
          const v = f(a[0], x);
          return typeof v === 'number' ? new Dbl(v) : v;
        }),
      );
      s.cmp = 'double';
      return s;
    }
    case 'boxed':
    case 'sequential':
      return o;
    case 'flatMap':
      return S(L.flatMap((x) => m.list(f(a[0], x))));
    case 'peek':
      L.forEach((x) => f(a[0], x));
      return o;
    case 'sorted':
      return S([...L].sort((x, y) => (a[0] ? m.num(f(a[0], x, y)) : m.compare(x, y))));
    case 'distinct':
      return S(L.filter((x, i) => L.findIndex((y) => m.equals(x, y)) === i));
    case 'limit':
      return S(L.slice(0, m.num(a[0])));
    case 'skip':
      return S(L.slice(m.num(a[0])));
    case 'takeWhile': {
      const i = L.findIndex((x) => !m.bool(f(a[0], x)));
      return S(i < 0 ? L : L.slice(0, i));
    }
    case 'forEach':
      L.forEach((x) => f(a[0], x));
      return undefined;
    case 'collect':
      return f(a[0], L);
    case 'toList':
      return new Coll('list', [...L], true);
    case 'toArray':
      return new Arr([...L]);
    case 'count':
      return L.length;
    case 'sum':
      return sum();
    case 'average':
      return new Opt(L.length ? new Dbl(m.num(sum()) / L.length) : null);
    case 'max':
    case 'min': {
      if (!L.length) return new Opt(null);
      const s = name === 'max' ? 1 : -1;
      return new Opt(L.reduce((x, y) => ((a[0] ? m.num(f(a[0], x, y)) : m.compare(x, y)) * s >= 0 ? x : y)));
    }
    case 'reduce':
      return a.length > 1
        ? L.reduce((x, y) => f(a[1], x, y), a[0])
        : new Opt(L.length ? L.reduce((x, y) => f(a[0], x, y)) : null);
    case 'anyMatch':
      return L.some((x) => m.bool(f(a[0], x)));
    case 'allMatch':
      return L.every((x) => m.bool(f(a[0], x)));
    case 'noneMatch':
      return !L.some((x) => m.bool(f(a[0], x)));
    case 'findFirst':
    case 'findAny':
      return new Opt(L.length ? L[0] : null);
  }
  return none(m, o, name);
}

// ---------- JavaScript ----------
export function toJson(m: Machine, v: unknown, pad = '', deep = ''): string | undefined {
  if (v === undefined || v instanceof Fn) return undefined;
  if (v === null || (typeof v === 'number' && !Number.isFinite(v))) return 'null';
  if (typeof v !== 'object') return JSON.stringify(v);
  const nl = pad ? `\n${deep}${pad}` : '',
    close = pad ? `\n${deep}` : '';
  if (v instanceof Arr)
    return v.a.length
      ? `[${nl}${v.a.map((x) => toJson(m, x, pad, deep + pad) ?? 'null').join(`,${nl}`)}${close}]`
      : '[]';
  if (v instanceof Obj) {
    const e = [...v.f]
      .filter(([k]) => k[0] !== '$')
      .map(([k, x]) => [k, toJson(m, x, pad, deep + pad)])
      .filter(([, x]) => x !== undefined);
    return e.length
      ? `{${nl}${e.map(([k, x]) => `${JSON.stringify(k)}:${pad ? ' ' : ''}${x}`).join(`,${nl}`)}${close}}`
      : '{}';
  }
  return '{}';
}
/** De un valor normal de TypeScript a uno del juego: para los datos que da cada reto. */
export function wrap(v: unknown): unknown {
  if (Array.isArray(v)) return new Arr(v.map(wrap));
  if (v && typeof v === 'object') {
    const o = new Obj('Object', null);
    for (const [k, x] of Object.entries(v)) o.f.set(k, wrap(x));
    return o;
  }
  return typeof v === 'function' ? nat(v as (...a: A) => unknown) : v;
}
/** Una promesa pendiente toma el resultado de otra y avisa a quienes la esperaban. */
export function settle(p: PromiseV, from: PromiseV) {
  if (from.wait) {
    from.wait.push(() => settle(p, from));
    return;
  }
  const waiting = p.wait ?? [];
  p.wait = undefined;
  p.v = from.v;
  p.err = from.err;
  for (const f of waiting) f();
}
export const failed = (message: string) => new PromiseV(undefined, new Thrown(error('Error', message)));

/** Funciones sueltas del lenguaje. */
export function jsGlobal(m: Machine, name: string): Fn | null {
  switch (name) {
    case 'parseInt':
      return nat((x, b) => Number.parseInt(m.str(x), b === undefined ? 10 : m.num(b)));
    case 'parseFloat':
      return nat((x) => Number.parseFloat(m.str(x)));
    case 'isNaN':
      return nat((x) => Number.isNaN(m.num(x)));
    case 'structuredClone':
      return nat((x) => copy(x));
    case 'encodeURIComponent':
      return nat((x) => encodeURIComponent(m.str(x)));
    case 'decodeURIComponent':
      return nat((x) => {
        try {
          return decodeURIComponent(m.str(x));
        } catch {
          return m.toss('URIError', 'URI mal formada');
        }
      });
  }
  return null;
}
const copy = (v: unknown): unknown => {
  if (v instanceof Arr) return new Arr(v.a.map(copy));
  if (v instanceof Obj && !v.def) {
    const o = new Obj(v.cls, null);
    for (const [k, x] of v.f) if (k !== '$frozen') o.f.set(k, copy(x));
    return o;
  }
  return v;
};
/** Texto o expresión regular, y el reemplazo como texto o función. */
const swap = (m: Machine, s: string, what: unknown, by: unknown, all: boolean) => {
  const f = (...x: unknown[]) =>
      by instanceof Fn
        ? m.str(
            m.apply(
              by,
              x.filter((y) => typeof y !== 'object'),
            ),
          )
        : '',
    re = what instanceof Re ? what.re : null;
  if (by instanceof Fn) return re ? s.replace(re, f) : all ? s.replaceAll(m.str(what), f) : s.replace(m.str(what), f);
  return re ? s.replace(re, m.str(by)) : all ? s.replaceAll(m.str(what), m.str(by)) : s.replace(m.str(what), m.str(by));
};
function jsStatic(m: Machine, cls: string, name: string, a: A): unknown {
  const keys = () =>
      a[0] instanceof Obj
        ? [...a[0].f.keys()].filter((k) => k[0] !== '$')
        : a[0] instanceof Arr
          ? a[0].a.map((_, i) => String(i))
          : m.toss('TypeError', `No se puede usar Object.${name} con ${a[0]}`),
    at = (k: string) => (a[0] as Obj).f.get(k);
  switch (`${cls}.${name}`) {
    case 'console.log':
    case 'console.error':
    case 'console.warn':
      m.print(a.map((x) => m.str(x)).join(' ') + '\n');
      return undefined;
    case 'Object.keys':
      return new Arr(keys());
    case 'Object.values':
      return new Arr(keys().map(at));
    case 'Object.entries':
      return new Arr(keys().map((k) => new Arr([k, at(k)])));
    case 'Object.fromEntries': {
      const o = new Obj('Object', null);
      for (const e of m.list(a[0])) {
        const [k, v] = m.list(e);
        o.f.set(m.str(k), v);
      }
      return o;
    }
    case 'Object.assign':
      for (const s of a.slice(1)) if (s instanceof Obj) for (const [k, v] of s.f) (a[0] as Obj).f.set(k, v);
      return a[0];
    case 'Object.freeze':
      if (a[0] instanceof Obj) a[0].f.set('$frozen', true);
      return a[0];
    case 'JSON.stringify':
      return toJson(m, a[0], a[2] ? ' '.repeat(m.num(a[2])) : '');
    case 'JSON.parse':
      try {
        return wrap(JSON.parse(m.str(a[0])));
      } catch {
        return m.toss('SyntaxError', 'El texto no es JSON válido');
      }
    case 'Array.isArray':
      return a[0] instanceof Arr;
    case 'Array.from': {
      const src =
        a[0] instanceof Obj ? Array.from({ length: m.num(a[0].f.get('length')) }, () => undefined) : m.list(a[0]);
      return new Arr(a[1] ? src.map((x, i) => m.apply(a[1], [x, i])) : [...src]);
    }
    case 'Number.isInteger':
      return Number.isInteger(a[0]);
    case 'Number.isNaN':
      return Number.isNaN(a[0]);
    case 'Number.isFinite':
      return Number.isFinite(a[0]);
    case 'Number.parseInt':
      return Number.parseInt(m.str(a[0]), 10);
    case 'Number.parseFloat':
      return Number.parseFloat(m.str(a[0]));
    case 'Array.of':
      return new Arr([...a]);
    case 'Object.hasOwn':
      return a[0] instanceof Obj && a[0].f.has(m.str(a[1]));
    case 'Object.groupBy': {
      const o = new Obj('Object', null);
      m.list(a[0]).forEach((x, i) => {
        const k = m.str(m.apply(a[1], [x, i]));
        if (!o.f.has(k)) o.f.set(k, new Arr([]));
        (o.f.get(k) as Arr).a.push(x);
      });
      return o;
    }
    case 'Promise.race':
    case 'Promise.any':
      return m.list(a[0])[0];
    case 'Promise.resolve':
      return a[0] instanceof PromiseV ? a[0] : new PromiseV(a[0]);
    case 'Promise.reject':
      return new PromiseV(undefined, new Thrown(a[0] instanceof Obj ? a[0] : error('Error', m.str(a[0]))));
    case 'Promise.all': {
      const r = m.list(a[0]),
        bad = r.find((x) => x instanceof PromiseV && x.err) as PromiseV | undefined;
      return bad ?? new PromiseV(new Arr(r.map((x) => (x instanceof PromiseV ? x.v : x))));
    }
    case 'Promise.allSettled':
      return new PromiseV(
        new Arr(
          m.list(a[0]).map((x) => {
            const o = new Obj('Object', null),
              p = x as PromiseV;
            o.f.set('status', p.err ? 'rejected' : 'fulfilled');
            o.f.set(p.err ? 'reason' : 'value', p.err ? p.err.obj : p.v);
            return o;
          }),
        ),
      );
  }
  return ['console', 'Object', 'JSON', 'Array', 'Promise'].includes(cls)
    ? m.toss('TypeError', `${cls}.${name} no existe`)
    : NONE;
}
/** Con args null se pide la propiedad, no la llamada. */
function jsMethod(m: Machine, o: unknown, name: string, args: A | null): unknown {
  const a = args ?? [],
    f = (...x: A) => m.apply(a[0], x),
    missing = () =>
      args
        ? m.toss('TypeError', `${name} no es una función de ${o instanceof Arr ? 'un arreglo' : m.typeName(o)}`)
        : undefined,
    num = (i: number, d?: number) => (a[i] === undefined ? d : m.num(a[i]));
  if (typeof o === 'string')
    switch (name) {
      case 'length':
        return o.length;
      case 'toUpperCase':
        return o.toUpperCase();
      case 'toLowerCase':
        return o.toLowerCase();
      case 'trim':
        return o.trim();
      case 'includes':
        return o.includes(m.str(a[0]));
      case 'startsWith':
        return o.startsWith(m.str(a[0]));
      case 'endsWith':
        return o.endsWith(m.str(a[0]));
      case 'indexOf':
        return o.indexOf(m.str(a[0]));
      case 'slice':
        return o.slice(num(0), num(1));
      case 'substring':
        return o.substring(num(0)!, num(1));
      case 'split':
        return new Arr(a[0] === undefined ? [o] : a[0] instanceof Re ? o.split(a[0].re) : o.split(m.str(a[0])));
      case 'replace':
        return swap(m, o, a[0], a[1], false);
      case 'replaceAll':
        return swap(m, o, a[0], a[1], true);
      case 'match': {
        const r = a[0] instanceof Re ? o.match(a[0].re) : o.match(m.str(a[0]));
        return r && new Arr([...r]);
      }
      case 'search':
        return a[0] instanceof Re ? o.search(a[0].re) : o.indexOf(m.str(a[0]));
      case 'localeCompare':
        return o.localeCompare(m.str(a[0]), 'es');
      case 'concat':
        return o + a.map((x) => m.str(x)).join('');
      case 'lastIndexOf':
        return o.lastIndexOf(m.str(a[0]));
      case 'charCodeAt':
        return o.charCodeAt(num(0, 0)!);
      case 'trimStart':
        return o.trimStart();
      case 'trimEnd':
        return o.trimEnd();
      case 'repeat':
        return o.repeat(Math.min(5000, num(0)!));
      case 'padStart':
        return o.padStart(num(0)!, a[1] === undefined ? ' ' : m.str(a[1]));
      case 'padEnd':
        return o.padEnd(num(0)!, a[1] === undefined ? ' ' : m.str(a[1]));
      case 'charAt':
        return o.charAt(num(0)!);
      case 'at':
        return o.at(num(0)!);
      case 'toString':
        return o;
    }
  if (o instanceof Re) {
    if (name === 'test') {
      o.re.lastIndex = 0;
      return o.re.test(m.str(a[0]));
    }
    if (name === 'exec') {
      const r = o.re.exec(m.str(a[0]));
      return r && new Arr([...r]);
    }
    if (name === 'source') return o.re.source;
  }
  if (typeof o === 'number') {
    if (name === 'toFixed') return o.toFixed(num(0, 0));
    if (name === 'toString') return String(o);
  }
  if (typeof o === 'boolean' && name === 'toString') return String(o);
  if (o instanceof Arr) {
    const L = o.a,
      cb = (x: unknown, i: number) => f(x, i, o),
      T = (x: unknown) => m.bool(x);
    switch (name) {
      case 'length':
        return L.length;
      case 'push':
        L.push(...a);
        return L.length;
      case 'pop':
        return L.pop();
      case 'shift':
        return L.shift();
      case 'unshift':
        L.unshift(...a);
        return L.length;
      case 'map':
        return new Arr(L.map(cb));
      case 'filter':
        return new Arr(L.filter((x, i) => T(cb(x, i))));
      case 'forEach':
        L.forEach(cb);
        return undefined;
      case 'find':
        return L.find((x, i) => T(cb(x, i)));
      case 'findIndex':
        return L.findIndex((x, i) => T(cb(x, i)));
      case 'some':
        return L.some((x, i) => T(cb(x, i)));
      case 'every':
        return L.every((x, i) => T(cb(x, i)));
      case 'includes':
        return L.includes(a[0]);
      case 'indexOf':
        return L.indexOf(a[0]);
      case 'join':
        return L.map((x) => (x === null || x === undefined ? '' : m.str(x))).join(
          a[0] === undefined ? ',' : m.str(a[0]),
        );
      case 'slice':
        return new Arr(L.slice(num(0), num(1)));
      case 'splice':
        return new Arr(L.splice(num(0)!, num(1, L.length)!, ...a.slice(2)));
      case 'concat':
        return new Arr(L.concat(...a.map((x) => (x instanceof Arr ? x.a : [x]))));
      case 'reverse':
        L.reverse();
        return o;
      case 'toReversed':
        return new Arr([...L].reverse());
      case 'fill':
        L.fill(a[0], num(1), num(2));
        return o;
      case 'keys':
        return new Arr(L.map((_, i) => i));
      case 'values':
        return new Arr([...L]);
      case 'entries':
        return new Arr(L.map((x, i) => new Arr([i, x])));
      case 'findLast':
        return [...L].reverse().find((x, i) => T(cb(x, L.length - 1 - i)));
      case 'findLastIndex': {
        const i = [...L].reverse().findIndex((x, j) => T(cb(x, L.length - 1 - j)));
        return i < 0 ? -1 : L.length - 1 - i;
      }
      case 'lastIndexOf':
        return L.lastIndexOf(a[0]);
      case 'with': {
        const c = [...L];
        c.splice(num(0)!, 1, a[1]);
        return new Arr(c);
      }
      case 'toSpliced': {
        const c = [...L];
        c.splice(num(0)!, num(1, L.length)!, ...a.slice(2));
        return new Arr(c);
      }
      case 'reduceRight': {
        const c = [...L].reverse();
        return a.length > 1 ? c.reduce((s, x) => f(s, x), a[1]) : c.reduce((s, x) => f(s, x));
      }
      case 'at':
        return L.at(num(0)!);
      case 'flat':
        return new Arr(L.flatMap((x) => (x instanceof Arr ? x.a : [x])));
      case 'flatMap':
        return new Arr(
          L.flatMap((x, i) => {
            const r = cb(x, i);
            return r instanceof Arr ? r.a : [r];
          }),
        );
      case 'reduce':
        if (a.length > 1) return L.reduce((s, x, i) => f(s, x, i), a[1]);
        if (!L.length) m.toss('TypeError', 'reduce sobre un arreglo vacío y sin valor inicial');
        return L.reduce((s, x, i) => f(s, x, i));
      case 'sort':
      case 'toSorted': {
        const s = name === 'sort' ? L : [...L];
        s.sort((x, y) => (a[0] ? m.num(f(x, y)) : m.compare(m.str(x), m.str(y))));
        return name === 'sort' ? o : new Arr(s);
      }
    }
    return missing();
  }
  if (o instanceof MapV)
    switch (name) {
      case 'size':
        return o.m.size;
      case 'get':
        return o.m.get(m.key(a[0]))?.[1];
      case 'set':
        o.m.set(m.key(a[0]), [a[0], a[1]]);
        return o;
      case 'has':
        return o.m.has(m.key(a[0]));
      case 'delete':
        return o.m.delete(m.key(a[0]));
      case 'clear':
        o.m.clear();
        return undefined;
      case 'keys':
        return new Arr([...o.m.values()].map(([k]) => k));
      case 'values':
        return new Arr([...o.m.values()].map(([, v]) => v));
      case 'entries':
        return new Arr([...o.m.values()].map((e) => new Arr([...e])));
      case 'forEach':
        for (const [k, v] of o.m.values()) f(v, k);
        return undefined;
    }
  if (o instanceof Coll)
    switch (name) {
      case 'size':
        return o.a.length;
      case 'has':
        return o.a.includes(a[0]);
      case 'add':
        add(m, o, a[0]);
        return o;
      case 'delete': {
        const i = o.a.indexOf(a[0]);
        if (i >= 0) o.a.splice(i, 1);
        return i >= 0;
      }
      case 'forEach':
        o.a.forEach((x) => f(x));
        return undefined;
    }
  if (o instanceof PromiseV) {
    const after = (g: unknown, v: unknown) => m.promise(() => m.apply(g, [v]));
    if (o.wait) {
      // aún no llega: se encadena para cuando llegue
      if (!['then', 'catch', 'finally'].includes(name)) return m.toss('TypeError', `Una promesa no tiene ${name}`);
      const out = new PromiseV(undefined);
      out.wait = [];
      o.wait.push(() => settle(out, jsMethod(m, o, name, a) as PromiseV));
      return out;
    }
    if (name === 'then') return o.err ? (a[1] ? after(a[1], o.err.obj) : o) : after(a[0], o.v);
    if (name === 'catch') return o.err ? after(a[0], o.err.obj) : o;
    if (name === 'finally') {
      m.apply(a[0], []);
      return o;
    }
    if (args === null) return undefined;
    return m.toss('TypeError', `Una promesa no tiene ${name}(): primero hay que esperarla con await`);
  }
  if (o instanceof Obj) {
    if (name === 'hasOwnProperty') return o.f.has(m.str(a[0]));
    if (name === 'toString') return m.str(o);
    return args ? m.toss('TypeError', `${name} no es una función`) : undefined;
  }
  return missing();
}
