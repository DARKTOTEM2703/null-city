// Un React pequeño para los niveles opcionales: componentes, estado, efectos, contexto y memo sobre el intérprete.
// Dibuja a un árbol propio; quien juega lo ve en un marco sin scripts, y los casos lo tocan como lo haría una persona.
import { nat, settle, wrap, failed } from './lib';
import { Arr, Dbl, Fn, Host, Obj, PromiseV, type Machine } from './run';

export type Dom = { tag: string; props: Map<string, unknown>; kids: (Dom | string)[]; path: string };
type Hook = { v?: unknown; set?: Fn; deps?: unknown[] | null; clean?: unknown; run?: unknown };
type Inst = {
  path: string;
  type: unknown;
  hooks: Hook[];
  props: Obj;
  tree: (Dom | string)[];
  ctx: Map<Obj, unknown>;
  /** Ya se dibujó una vez: su número de hooks no puede cambiar. */ ready?: boolean;
};
/** Lo que contesta «pedir»: milisegundos que tarda y el dato, o null si falla. */
export type Net = Record<string, [number, unknown]>;
const same = (a: unknown, b: unknown) =>
  a === b ||
  (a instanceof Dbl && b instanceof Dbl && a.n === b.n) ||
  (typeof a === 'number' && Number.isNaN(a) && Number.isNaN(b));
const isEl = (v: unknown): v is Obj => v instanceof Obj && v.cls === 'Elemento';

export class MiniReact {
  private insts = new Map<string, Inst>();
  private live = new Set<string>();
  private now: Inst | null = null;
  private at = 0;
  private dirty = new Set<string>();
  private ctx = new Map<Obj, unknown>();
  private effects: { h: Hook; run: unknown }[] = [];
  private root: unknown = null;
  private clock = 0;
  private tasks: { id: number; at: number; every: number; fn: () => void }[] = [];
  private ids = 0;
  private busy = false;
  tree: (Dom | string)[] = [];
  warnings: string[] = [];

  constructor(
    private m: Machine,
    net: Net = {},
  ) {
    const g = (name: string, f: (...a: unknown[]) => unknown) =>
      m.globals.vars.set(name, { v: nat(f), set: true, final: true, host: true });
    g('h', (type, props, ...kids) => {
      const o = new Obj('Elemento', null),
        p = props as Obj;
      if (kids.length > 1) {
        const list = new Arr(kids);
        this.written.add(list);
        p.f.set('children', list);
      } else if (kids.length) p.f.set('children', kids[0]);
      o.f.set('type', type);
      o.f.set('props', p);
      return o;
    });
    g('useState', (init) => {
      const h = this.hook(() => ({ v: init instanceof Fn ? m.apply(init, []) : init }));
      return new Arr([h.v, (h.set ??= this.setter(h))]);
    });
    g('useReducer', (red, init) => {
      const h = this.hook(() => ({ v: init }));
      h.run = red;
      const at = this.now!;
      return new Arr([
        h.v,
        (h.set ??= nat((a) => {
          this.change(h, m.apply(h.run, [h.v, a]), at);
          return undefined;
        })),
      ]);
    });
    g(
      'useRef',
      (init) =>
        this.hook(() => {
          const o = new Obj('Object', null);
          o.f.set('current', init);
          return { v: o };
        }).v,
    );
    const memo = (f: unknown, deps: unknown, value: (x: unknown) => unknown) => {
      const d = deps instanceof Arr ? [...deps.a] : null,
        h = this.hook(() => ({ deps: undefined }));
      if (!h.deps || !d || d.some((x, i) => !same(x, h.deps![i]))) {
        h.v = value(f);
        h.deps = d;
      }
      return h.v;
    };
    g('useMemo', (f, deps) => memo(f, deps, (x) => m.apply(x, [])));
    g('useCallback', (f, deps) => memo(f, deps, (x) => x));
    g('useEffect', (f, deps) => {
      const d = deps instanceof Arr ? [...deps.a] : null,
        h = this.hook(() => ({ deps: undefined }));
      if (h.deps === undefined || !d || !h.deps || d.some((x, i) => !same(x, h.deps![i])))
        this.effects.push({ h, run: f });
      h.deps = d;
      return undefined;
    });
    g('createContext', (def) => {
      const c = new Obj('Contexto', null),
        p = new Obj('Proveedor', null);
      p.f.set('de', c);
      c.f.set('Provider', p);
      c.f.set('$def', def);
      return c;
    });
    g('useContext', (c) => {
      if (!this.now) this.out('useContext');
      return this.ctx.has(c as Obj) ? this.ctx.get(c as Obj) : (c as Obj).f.get('$def');
    });
    g('memo', (c) => {
      const o = new Obj('Memo', null);
      o.f.set('de', c);
      return o;
    });
    const timer = (every: boolean) => (f: unknown, ms: unknown) => {
      const t = Math.max(1, m.num(ms ?? 0));
      this.tasks.push({ id: ++this.ids, at: this.clock + t, every: every ? t : 0, fn: () => void m.apply(f, []) });
      return this.ids;
    };
    g('setTimeout', timer(false));
    g('setInterval', timer(true));
    for (const n of ['clearTimeout', 'clearInterval'])
      g(n, (id) => {
        this.tasks = this.tasks.filter((t) => t.id !== id);
        return undefined;
      });
    g('pedir', (route) => {
      const p = new PromiseV(undefined),
        hit = net[m.str(route)];
      p.wait = [];
      this.tasks.push({
        id: ++this.ids,
        at: this.clock + (hit?.[0] ?? 100),
        every: 0,
        fn: () => settle(p, hit && hit[1] !== null ? new PromiseV(wrap(hit[1])) : failed('sin red')),
      });
      return p;
    });
    g('pantalla', (el) => {
      this.mount(el);
      return this.screen();
    });
  }
  private out(name: string): never {
    return this.m.fail(`${name} es un hook: solo funciona dentro de un componente, mientras se dibuja.`);
  }
  private hook(make: () => Hook): Hook {
    const i = this.now;
    if (!i) this.out('Eso');
    if (this.at === i!.hooks.length) {
      if (i!.ready)
        this.m.fail(
          'Este hook aparece en unos dibujos y en otros no. Los hooks van siempre arriba, fuera de if y de ciclos.',
        );
      i!.hooks.push(make());
    }
    return i!.hooks[this.at++];
  }
  private setter(h: Hook) {
    const at = this.now!;
    return nat((v) => {
      this.change(h, v instanceof Fn ? this.m.apply(v, [h.v]) : v, at);
      return undefined;
    });
  }
  private change(h: Hook, v: unknown, at: Inst) {
    if (same(h.v, v)) return;
    h.v = v;
    if (this.insts.get(at.path) === at) this.dirty.add(at.path);
    if (this.now === at)
      this.m.fail(
        'Se cambia el estado mientras se dibuja, y eso obliga a dibujar otra vez sin fin. ¿Escribiste onClick={f()} en vez de onClick={f}?',
      );
  }

  mount(el: unknown) {
    this.unmount();
    this.root = el;
    this.dirty.add('');
    this.flush();
  }
  unmount() {
    for (const i of this.insts.values()) this.clean(i);
    this.insts.clear();
    this.tree = [];
    this.root = null;
  }
  private clean(i: Inst) {
    for (const h of i.hooks)
      if (h.clean instanceof Fn) {
        const f = h.clean;
        h.clean = undefined;
        this.m.apply(f, []);
      }
  }
  /** Dibuja hasta que nada cambie, y corre los efectos entre un dibujo y otro. */
  flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let n = 0; this.dirty.size; n++) {
        if (n > 40)
          this.m.fail(
            'Se vuelve a dibujar sin parar: un efecto cambia el estado que lo dispara. Revisa su lista de dependencias.',
          );
        const changed = this.dirty;
        this.dirty = new Set();
        this.changed = changed;
        this.live = new Set();
        this.ctx = new Map();
        this.effects = [];
        this.tree = this.draw(this.root, 'r');
        for (const [p, i] of this.insts)
          if (!this.live.has(p)) {
            this.insts.delete(p);
            this.clean(i);
          }
        for (const e of this.effects) {
          if (e.h.clean instanceof Fn) this.m.apply(e.h.clean, []);
          const c = this.m.apply(e.run, []);
          if (c instanceof PromiseV)
            this.m.fail('La función de useEffect no puede ser async: lo que devuelve es su limpieza.');
          e.h.clean = c;
        }
      }
    } finally {
      this.busy = false;
    }
  }
  private changed = new Set<string>();
  private keep(path: string) {
    for (const p of this.insts.keys()) if (p === path || p.startsWith(`${path}/`)) this.live.add(p);
  }
  private draw(v: unknown, path: string): (Dom | string)[] {
    if (v === null || v === undefined || typeof v === 'boolean') return [];
    if (typeof v === 'string' || typeof v === 'number') return v === '' ? [] : [String(v)];
    if (v instanceof Arr) {
      let bare = false;
      const seen = new Set<string>();
      const out = v.a.flatMap((x, i) => {
        const key = isEl(x) ? (x.f.get('props') as Obj).f.get('key') : undefined,
          id = key === undefined ? String(i) : `k${this.m.str(key)}`;
        if (isEl(x) && key === undefined) bare = true;
        if (seen.has(id)) this.warn('Hay dos elementos con la misma key en una lista.');
        seen.add(id);
        return this.draw(x, `${path}/${id}`);
      });
      if (bare && !this.written.has(v)) this.warn('A los elementos de una lista les falta su key.');
      return out;
    }
    if (!isEl(v))
      return this.m.fail(
        v instanceof Fn
          ? 'Hay una función donde iba algo que dibujar. ¿Faltó llamarla?'
          : v instanceof PromiseV
            ? 'Una promesa no se puede dibujar: guarda su resultado en el estado.'
            : 'Un objeto no se puede dibujar tal cual. Muestra uno de sus datos, como {foco.nombre}.',
      );
    const type = v.f.get('type'),
      props = v.f.get('props') as Obj,
      kids = () => props.f.get('children');
    if (type === '$grupo') return this.draw(kids(), `${path}/g`);
    if (typeof type === 'string')
      return [{ tag: type, props: props.f, kids: this.draw(kids(), `${path}/${type}`), path }];
    if (type instanceof Obj && type.cls === 'Proveedor') {
      const c = type.f.get('de') as Obj,
        had = this.ctx.has(c),
        old = this.ctx.get(c);
      this.ctx.set(c, props.f.get('value'));
      const out = this.draw(kids(), `${path}/p`);
      if (had) this.ctx.set(c, old);
      else this.ctx.delete(c);
      return out;
    }
    const light = type instanceof Obj && type.cls === 'Memo',
      fn = light ? (type as Obj).f.get('de') : type;
    if (!(fn instanceof Fn))
      return this.m.fail(
        type === undefined
          ? 'Ese componente no existe. Revisa su nombre y que empiece con mayúscula.'
          : 'Un componente es una función que devuelve JSX.',
      );
    const here = `${path}/c`;
    let inst = this.insts.get(here);
    if (inst && inst.type !== type) {
      this.clean(inst);
      for (const p of [...this.insts.keys()])
        if (p.startsWith(`${here}/`)) {
          this.clean(this.insts.get(p)!);
          this.insts.delete(p);
        }
      inst = undefined;
    }
    if (
      inst &&
      light &&
      ![...this.changed].some((p) => p === here || p.startsWith(`${here}/`)) &&
      inst.props.f.size === props.f.size &&
      [...props.f].every(([k, x]) => same(x, inst!.props.f.get(k))) &&
      [...inst.ctx].every(([k, x]) => same(x, this.ctx.get(k)))
    ) {
      this.keep(here);
      return inst.tree;
    }
    const fresh = !inst;
    inst ??= { path: here, type, hooks: [], props, tree: [], ctx: new Map() };
    this.insts.set(here, inst);
    this.live.add(here);
    inst.props = props;
    inst.ctx = new Map(this.ctx);
    const back = this.now,
      at = this.at;
    this.now = inst;
    this.at = 0;
    let out: unknown;
    try {
      out = this.m.apply(fn, [props]);
      if (!fresh && this.at !== inst.hooks.length)
        this.m.fail('Un hook se saltó en este dibujo. Los hooks van siempre arriba, antes de cualquier return.');
    } finally {
      inst.ready = true;
      this.now = back;
      this.at = at;
    }
    if (out === undefined)
      this.m.fail('Este componente no devuelve nada. ¿Le falta un return, o los paréntesis después de return?');
    return (inst.tree = this.draw(out, here));
  }
  /** Los hijos escritos uno tras otro en el JSX no necesitan key; los que salen de un arreglo, sí. */
  private written = new WeakSet<Arr>();
  private warn(s: string) {
    if (!this.warnings.includes(s)) this.warnings.push(s);
  }

  // ---- tocar lo dibujado ----
  all(list = this.tree): Dom[] {
    return list.flatMap((d) => (typeof d === 'string' ? [] : [d, ...this.all(d.kids)]));
  }
  text(list = this.tree): string {
    const block = (d: Dom | string | undefined) => typeof d === 'object' && !INLINE.has(d.tag);
    return list.reduce<string>((s, d, i) => {
      const x = typeof d === 'string' ? d : this.text(d.kids);
      return s + (i && s && x && (block(d) || block(list[i - 1])) && !/\s$/.test(s) && !/^\s/.test(x) ? ' ' : '') + x;
    }, '');
  }
  name(d: Dom) {
    const a = d.props.get('aria-label');
    return (typeof a === 'string' ? a : this.text(d.kids)).trim();
  }
  fire(d: Dom, type: string, target: Record<string, unknown> = {}): boolean {
    this.m.steps = 0;
    const f = d.props.get(type);
    let stopped = false;
    if (!f) return false;
    if (!(f instanceof Fn))
      this.m.fail(`${type} espera una función y recibió ${this.m.typeName(f)}. ¿Le pusiste paréntesis de más?`);
    const e = wrap({ target: { name: d.props.get('name'), ...target } }) as Obj;
    e.f.set(
      'preventDefault',
      nat(() => {
        stopped = true;
        return undefined;
      }),
    );
    this.m.apply(f, [e]);
    this.flush();
    return stopped;
  }
  parents(d: Dom, list = this.tree, up: Dom[] = []): Dom[] | null {
    for (const x of list)
      if (typeof x !== 'string') {
        if (x === d) return up;
        const r = this.parents(d, x.kids, [x, ...up]);
        if (r) return r;
      }
    return null;
  }
  click(d: Dom) {
    if (d.props.get('disabled') === true) return;
    const chain = [d, ...(this.parents(d) ?? [])],
      form =
        d.tag === 'button' && (d.props.get('type') ?? 'submit') === 'submit'
          ? chain.find((x) => x.tag === 'form')
          : undefined;
    for (const x of chain) this.fire(x, 'onClick');
    if (form) {
      const now = this.all().find((x) => x.path === form.path);
      if (now) this.submit(now);
    }
  }
  submit(form: Dom) {
    if (form.props.get('onSubmit') && !this.fire(form, 'onSubmit'))
      this.m.fail('Al enviar el formulario la página se recargaría y se perdería todo. Falta e.preventDefault().');
  }
  advance(ms: number) {
    const end = this.clock + ms;
    for (let n = 0; n < 2000; n++) {
      const t = this.tasks.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!t) break;
      this.clock = t.at;
      if (t.every) t.at += t.every;
      else this.tasks = this.tasks.filter((x) => x !== t);
      this.m.steps = 0;
      t.fn();
      this.flush();
    }
    this.clock = end;
  }
  private field(label: string): Dom {
    const all = this.all(),
      fields = all.filter((d) => ['input', 'textarea', 'select'].includes(d.tag)),
      l = all.find(
        (d) =>
          d.tag === 'label' &&
          this.name(d)
            .replace(/[:*]\s*$/, '')
            .trim() === label,
      ),
      inside = l && this.all(l.kids).find((d) => fields.includes(d));
    return (
      inside ??
      fields.find(
        (d) =>
          (l && d.props.get('id') !== undefined && d.props.get('id') === l.props.get('htmlFor')) ||
          d.props.get('aria-label') === label,
      ) ??
      this.m.fail(
        l
          ? `La etiqueta «${label}» no está unida a su campo. Une htmlFor con id.`
          : `No encuentro ningún campo con la etiqueta «${label}».`,
      )
    );
  }
  private screen(): Host {
    const s: Host = new Host('Pantalla', {}),
      chain =
        (f: (...a: string[]) => void) =>
        (...a: unknown[]) => {
          f(...a.map((x) => this.m.str(x)));
          return s;
        };
    s.methods = {
      texto: () => this.text().replace(/\s+/g, ' ').trim(),
      html: () => toHtml(this.tree),
      hay: (t) => this.text().includes(this.m.str(t)),
      cuenta: (tag) => this.all().filter((d) => d.tag === tag).length,
      avisos: () => this.warnings.length,
      lee: (tag) => {
        const d = this.all().find((x) => x.tag === tag);
        return d ? this.text(d.kids).trim() : this.m.fail(`Todavía no hay ningún <${tag}> dibujado.`);
      },
      valor: (l) => {
        const f = this.field(this.m.str(l)),
          v = f.props.get(f.props.get('type') === 'checkbox' ? 'checked' : 'value');
        return v === undefined ? '' : v;
      },
      atributo: (tag, a) =>
        this.all()
          .find((d) => d.tag === tag)
          ?.props.get(this.m.str(a)) ?? null,
      apagado: (n) => this.button(this.m.str(n)).props.get('disabled') === true,
      pulsa: chain((n) => this.click(this.button(n))),
      escribe: chain((l, v) => {
        const f = this.field(l);
        if (!f.props.get('onChange') && f.props.get('value') !== undefined)
          this.m.fail(`«${l}» tiene value pero no onChange: no se puede escribir en él.`);
        this.fire(f, 'onChange', { value: v });
      }),
      marca: chain((l) => {
        const f = this.field(l);
        this.fire(f, 'onChange', { checked: f.props.get('checked') !== true });
      }),
      avanza: (ms) => {
        this.advance(this.m.num(ms));
        return s;
      },
      cambia: (el) => {
        this.root = el;
        this.dirty.add('');
        this.flush();
        return s;
      },
      quita: () => {
        this.unmount();
        return s;
      },
    };
    return s;
  }
  private button(name: string): Dom {
    const b = this.all().filter((d) => ['button', 'a', 'summary'].includes(d.tag));
    return (
      b.find((d) => this.name(d) === name) ??
      this.m.fail(
        this.all().some((d) => d.props.get('onClick') && this.name(d) === name)
          ? `«${name}» se puede pulsar, pero no es un button: con teclado no se alcanza.`
          : `No hay ningún botón que diga «${name}».`,
      )
    );
  }
}
const INLINE = new Set(['b', 'strong', 'em', 'i', 'span', 'small', 'code']);
const VOID = new Set(['input', 'img', 'br', 'hr']),
  esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Texto HTML del árbol. Todo va escapado y sin manejadores: el marco donde se muestra no ejecuta nada. */
export function toHtml(list: (Dom | string)[], paths = false): string {
  return list
    .map((d) => {
      if (typeof d === 'string') return esc(d);
      if (
        !/^[a-z][a-z0-9]*$/.test(d.tag) ||
        ['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'style'].includes(d.tag)
      )
        return '';
      const attrs = [...d.props].flatMap(([k, given]) => {
        const v = typeof given === 'boolean' && /^(aria|data)-/.test(k) ? String(given) : given; // en aria-*, «false» también dice algo
        if (
          k === 'children' ||
          k === 'key' ||
          k === 'ref' ||
          /^on/i.test(k) ||
          v === null ||
          v === undefined ||
          v === false
        )
          return [];
        const name = k === 'className' ? 'class' : k === 'htmlFor' ? 'for' : k;
        if (!/^[a-zA-Z][\w-]*$/.test(name)) return [];
        if (k === 'style' && v instanceof Obj)
          return [
            `style="${esc([...v.f].map(([p, x]) => `${p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${typeof x === 'number' && !/opacity|weight|flex|index|height$/i.test(p) ? `${x}px` : String(x)}`).join(';'))}"`,
          ];
        if ((name === 'href' || name === 'src') && !/^(#|\/|data:image\/)/.test(String(v))) return [];
        return [v === true ? name : `${name}="${esc(String(v instanceof Dbl ? v.n : v))}"`];
      });
      if (paths) attrs.push(`data-p="${esc(d.path)}"`);
      if (d.tag === 'textarea')
        return `<textarea ${attrs.join(' ')}>${esc(String(d.props.get('value') ?? ''))}</textarea>`;
      return `<${[d.tag, ...attrs].join(' ')}>${VOID.has(d.tag) ? '' : `${toHtml(d.kids, paths)}</${d.tag}>`}`;
    })
    .join('');
}
