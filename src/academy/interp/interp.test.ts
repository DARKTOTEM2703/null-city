import { describe, expect, it } from 'vitest';
import { MiniReact } from './react';
import { execute } from './run';
const j = (src: string, call?: string, input: string[] = []) => {
  const r = execute('java', src, call, input);
  return r.error ? `! ${r.error.line}: ${r.error.message}` : r.shown;
};
const js = (src: string, call?: string) => {
  const r = execute('js', src, call);
  return r.error ? `! ${r.error.line}: ${r.error.message}` : r.shown;
};

describe('Java pequeño', () => {
  it('programa con main, tipos y formato', () => {
    expect(
      j(
        'public class Main { public static void main(String[] args) { int a = 7, b = 2; double c = a / b; System.out.println(a / b + " " + c + " " + 7 / 2.0 + " " + (int) 3.9 + " " + a % b); System.out.printf("%.2f|%5d|%s%n", 3.14159, 42, "x"); } }',
      ),
    ).toBe('3 3.0 3.5 3 1\n3.14|   42|x');
    expect(
      j(
        'char c = \'a\'; c++; System.out.println(c); int n = \'a\' + 1; System.out.println(n); System.out.println("Hola".charAt(0) + "!");',
      ),
    ).toBe('b\n98\nH!');
  });
  it('ciclos, switch y arreglos', () => {
    expect(
      j(
        'int f(int n){ int s=0; for(int i=1;i<=n;i++){ if(i%2==0) continue; if(i>7) break; s+=i; } return s; }',
        'f(20)',
      ),
    ).toBe('16');
    expect(
      j(
        'String d(int n){ return switch(n){ case 1, 7 -> "fin"; case 2 -> { yield "lunes"; } default -> "otro"; }; }',
        'd(1)+d(2)+d(3)',
      ),
    ).toBe('finlunesotro');
    expect(
      j(
        'int v(int n){ int r=0; switch(n){ case 1: r+=1; case 2: r+=2; break; default: r=9; } return r; }',
        'v(1)*100+v(2)*10+v(3)',
      ),
    ).toBe('329');
    expect(
      j(
        'int[] a={3,1,2}; int[][] g=new int[2][3]; g[1][2]=5; Arrays.sort(a); for(int x: a) System.out.print(x); System.out.print(g[1][2]+g.length+g[0].length);',
      ),
    ).toBe('12310');
  });
  it('clases, herencia, interfaces, records y enums', () => {
    const src =
      'interface Voz { String di(); default String dos(){ return di()+di(); } } abstract class A implements Voz { protected String n; A(String n){ this.n=n; } abstract int p(); public String toString(){ return n+p(); } } class G extends A { G(){ super("gato"); } int p(){ return 4; } @Override public String di(){ return "miau"; } } record P(int x,int y){ int sum(){ return x+y; } } enum E { ON, OFF }';
    expect(
      j(src, 'new G() + new G().dos() + new P(1,2) + new P(1,2).equals(new P(1,2)) + new P(3,4).sum() + E.ON'),
    ).toBe('gato4miaumiauP[x=1, y=2]true7ON');
  });
  it('colecciones, lambdas, streams y Optional', () => {
    const src = 'record T(String z,int w){} List<T> ts = List.of(new T("a",3),new T("b",9),new T("a",5));';
    expect(j(src, 'ts.stream().filter(t -> t.w() > 3).map(T::z).collect(Collectors.joining(","))')).toBe('b,a');
    expect(j(src, 'ts.stream().collect(Collectors.groupingBy(T::z, Collectors.counting()))')).toBe('{a=2, b=1}');
    expect(j(src, 'ts.stream().sorted(Comparator.comparing(T::w).reversed()).map(t -> t.w()).toList()')).toBe(
      '[9, 5, 3]',
    );
    expect(j(src, 'ts.stream().mapToInt(T::w).sum() + ts.stream().mapToInt(T::w).max().getAsInt()')).toBe('26');
    expect(
      j(
        'Map<String,Integer> m = new HashMap<>(); for (String s : "a b a".split(" ")) m.merge(s, 1, Integer::sum);',
        'm.get("a") + m.getOrDefault("z", 0)',
      ),
    ).toBe('2');
    expect(j('Optional<String> o = Optional.ofNullable(null);', 'o.map(String::toUpperCase).orElse("nada")')).toBe(
      'nada',
    );
    expect(j('Function<Integer,Integer> d = x -> x * 2;', 'd.andThen(x -> x + 1).apply(5)')).toBe('11');
    expect(
      j(
        'Deque<Integer> p = new ArrayDeque<>(); p.push(1); p.push(2); Queue<Integer> q = new LinkedList<>(List.of(5)); ',
        'p.pop() + q.size()',
      ),
    ).toBe('3');
    expect(j('', 'LocalDate.of(2024, 1, 31).plusMonths(1)')).toBe('2024-02-29');
  });
  it('excepciones y Scanner', () => {
    const src =
      'class SinLuz extends RuntimeException { SinLuz(String m){ super(m); } } String f(String s){ try { int n = Integer.parseInt(s); if (n < 0) throw new SinLuz("neg"); return "ok" + 10 / n; } catch (NumberFormatException e) { return "nan"; } catch (SinLuz | ArithmeticException e) { return e.getMessage(); } finally { System.out.print("."); } }';
    expect(j(src, 'f("5") + f("x") + f("-1") + f("0")')).toBe('ok2nanneg/ by zero');
    expect(
      j(
        'Scanner in = new Scanner(System.in); int n = in.nextInt(); in.nextLine(); String s = in.nextLine(); System.out.println(s + n);',
        undefined,
        ['4', 'hola'],
      ),
    ).toBe('hola4');
  });
  it('explica los errores en español y con su línea', () => {
    for (const [src, want] of [
      ['int x = 5\nint y = 2;', '! 1: Falta un punto y coma'],
      ['int x = "a";', 'Esperaba int y llegó String'],
      ['int x = 2.5;', 'no guarda decimales'],
      ['String s = "a;', 'sin cerrar'],
      ['int x = y;', 'No existe nada llamado y'],
      ['while (true) { }', 'nunca termina'],
      ['int f(int n){ if(n>0) return 1; } int z = f(0);', 'sin return'],
      ['int f(int n){ return f(n); } int z = f(1);', 'sin parar'],
      ['int[] a = {1}; int b = a[1];', 'ArrayIndexOutOfBoundsException: Index 1'],
      ['String a = "x"; if (a == "x") { }', '.equals()'],
      ['final int a = 1; a = 2;', 'es final'],
      ['String s = null; s.length();', 'NullPointerException'],
      ['interface I { void a(); } class C implements I { }', 'le falta escribir el método a()'],
      ['class C { private int x = 1; } int y = new C().x;', 'es privado'],
      ['List<Integer> l = List.of(1); l.add(2);', 'UnsupportedOperationException'],
      ['int x = 1; int x = 2;', 'Ya existe'],
      ['void f(){ } int x = f();', 'void'],
      ['x + 1;', 'no hace nada'],
      ['if (1) { }', 'verdadero o falso'],
    ] as const)
      expect(j(src), src).toContain(want);
  });
});
describe('JavaScript pequeño', () => {
  it('datos, funciones y textos', () => {
    expect(
      js(
        'const t=[{n:"a",v:3},{n:"b",v:9}]; const {n, ...r} = {n:1, v:2, w:3}; const [x, , y=7] = [4, 5];',
        'n + JSON.stringify(r) + x + y',
      ),
    ).toBe('1{"v":2,"w":3}47');
    expect(
      js(
        'const t=[{n:"a",v:3},{n:"b",v:9}]; const f=({n,v})=>`${n}:${v > 5 ? "alto" : "bajo"}`;',
        't.map(f).join(" ")',
      ),
    ).toBe('a:bajo b:alto');
    expect(
      js('const o={a:1,b:{c:2}}; const p={...o,a:5};', 'JSON.stringify(p) + o.a + (o.x?.y ?? "no") + typeof o.z'),
    ).toBe('{"a":5,"b":{"c":2}}1noundefined');
    expect(
      js('function cuenta(){ let n=0; return { mas(){ n++; return n } } } const c=cuenta(); c.mas();', 'c.mas()'),
    ).toBe('2');
    expect(
      js(
        'const m = new Map(); for (const [k,v] of Object.entries({a:1,b:2})) m.set(k, v*2);',
        '[...m.values()].reduce((a,b)=>a+b, 0)',
      ),
    ).toBe('6');
    expect(
      js(
        'class A { constructor(n){ this.n=n } hola(){ return "hola " + this.n } } class B extends A { constructor(){ super("b") } }',
        'new B().hola()',
      ),
    ).toBe('hola b');
  });
  it('promesas y errores', () => {
    expect(
      js(
        'const dato = async (x) => { if (!x) throw new Error("vacío"); return x * 2 }; async function f(x){ try { const v = await dato(x); return v } catch (e) { return e.message } }',
        'Promise.all([f(2), f(0)])',
      ),
    ).toBe("[4, 'vacío']");
    expect(js('const x = 1; x = 2;')).toContain('es const');
    expect(js('const a = null; a.b;')).toContain('!');
    expect(js('let a = null; let c = a.b;')).toContain('No se puede leer «b» de null');
  });
  it('TypeScript: lee los tipos y sigue', () => {
    expect(
      js(
        'interface T { id: number; tags?: string[] }\ntype R = { ok: true; v: T } | { ok: false; e: string };\nfunction f(r: R): string { return r.ok ? String(r.v.id) : r.e }\nconst g = <T,>(x: T): T => x;'
          .split('\n')
          .slice(0, 3)
          .join('\n'),
        'f({ ok: false, e: "no" }) + f({ ok: true, v: { id: 3 } })',
      ),
    ).toBe('no3');
  });
});

describe('React pequeño', () => {
  const r = (src: string, call: string, net = {}) => {
    const o = execute('js', src, call, [], {}, (m) => void new MiniReact(m, net));
    return o.error ? `! ${o.error.line}: ${o.error.message}` : o.shown;
  };
  it('JSX: textos, propiedades, condiciones, listas y componentes', () => {
    const src = `import { useState } from 'react';
type Props = { nombre: string; children?: unknown };
function Foco({ nombre, on = false, children }: Props & { on?: boolean }) {
  // <esto no es JSX>
  return (
    <li className={on ? 'on' : 'off'} data-x="1">
      ¿Qué tal, {nombre}? {children}
      {on && <b>¡Sí!</b>}
    </li>
  );
}
export default function App() {
  const l = [{ id: 1, n: 'sol' }, { id: 2, n: 'mar' }];
  return <><ul>{l.map((f) => <Foco key={f.id} nombre={f.n} on={f.id > 1}>{f.id < 2 ? 'uno' : null}</Foco>)}</ul><img src="/a.png" alt="" /></>;
}`;
    expect(r(src, 'pantalla(<App />).html()')).toBe(
      '<ul><li class="off" data-x="1">¿Qué tal, sol? uno</li><li class="on" data-x="1">¿Qué tal, mar? <b>¡Sí!</b></li></ul><img src="/a.png" alt="">',
    );
    expect(r(src, 'pantalla(<App />).avisos()')).toBe('0');
    expect(r('const A = () => <p>{[1,2].map((n) => <b>{n}</b>)}</p>;', 'pantalla(<A />).avisos()')).toBe('1');
  });
  it('estado, eventos, formularios y etiquetas', () => {
    const src = `function App() { const [n, setN] = useState<number>(0), [t, setT] = useState(''), [ok, setOk] = useState('');
      return <form onSubmit={(e) => { e.preventDefault(); setOk(t); }}><p>{n}</p><button type="button" onClick={() => { setN(n + 1); setN((x) => x + 1); }}>Más</button><label htmlFor="q">Nombre</label><input id="q" value={t} onChange={(e) => setT(e.target.value)} /><button>Enviar</button><i>{ok}</i></form>; }`;
    expect(r(src, "pantalla(<App />).pulsa('Más').pulsa('Más').escribe('Nombre', 'Ana').pulsa('Enviar').texto()")).toBe(
      '4 Más Nombre Enviar Ana',
    );
    expect(r(src, "pantalla(<App />).escribe('Correo', 'x')")).toContain('ningún campo con la etiqueta «Correo»');
    expect(
      r('const A = () => <form onSubmit={() => {}}><button>Ir</button></form>;', "pantalla(<A />).pulsa('Ir')"),
    ).toContain('preventDefault');
  });
  it('efectos con limpieza, reloj, pedidos fuera de orden, contexto, reducer y memo', () => {
    expect(
      r(
        "const log = []; function R() { const [s, setS] = useState(0); useEffect(() => { const id = setInterval(() => setS((x) => x + 1), 1000); return () => { clearInterval(id); log.push('fin'); }; }, []); return <p>{s}</p>; }",
        "[pantalla(<R />).avanza(3500).texto(), pantalla(<R />).quita().avanza(9000).texto(), log.length].join('|')",
      ),
    ).toBe('3||2');
    const net = { a: [300, 'A'], b: [100, 'B'], c: [50, null] } as const,
      page = (guard: string) =>
        `function P({ id }) { const [d, setD] = useState('…'); useEffect(() => { let on = true; pedir(id).then((x) => { ${guard} setD(x); }).catch(() => setD('mal')); return () => { on = false; }; }, [id]); return <p>{d}</p>; }`;
    expect(r(page(''), 'pantalla(<P id="a" />).cambia(<P id="b" />).avanza(500).texto()', net)).toBe('A');
    expect(r(page('if (on)'), 'pantalla(<P id="a" />).cambia(<P id="b" />).avanza(500).texto()', net)).toBe('B');
    expect(r(page(''), 'pantalla(<P id="c" />).avanza(60).texto()', net)).toBe('mal');
    expect(r(page(''), 'pantalla(<P id="a" />).texto()', net)).toBe('…');
    expect(
      r(
        "const T = createContext('día'); let veces = 0; const H = memo(() => { veces++; return <i>{useContext(T)}</i>; }); function A() { const [s, d] = useReducer((e, a) => a === 't' ? { ...e, t: 'noche' } : { ...e, n: e.n + 1 }, { t: 'día', n: 0 }); return <T.Provider value={s.t}><button onClick={() => d('n')}>n</button><button onClick={() => d('t')}>t</button><H /></T.Provider>; }",
        "pantalla(<A />).pulsa('n').pulsa('n').pulsa('t').texto() + veces",
      ),
    ).toBe('n t noche2');
  });
  it('explica los tropiezos de siempre', () => {
    for (const [src, want] of [
      ['const A = () => <p>hola</b>;', 'se cierra </b>'],
      ['const A = () => <p>hola;', 'falta su cierre'],
      ['function A() { return <button onClick={setN()}>x</button>; }', 'setN no existe'],
      ['function A() { const [n, s] = useState(0); s(n + 1); return <p />; }', 'mientras se dibuja'],
      ['function A() { const [n, s] = useState(0); useEffect(() => { s(n + 1); }); return <p>{n}</p>; }', 'sin parar'],
      ['function A() { <p>hola</p>; }', 'no devuelve nada'],
      ['function A() { return; }', 'no devuelve nada'],
      ['const A = () => <p>{{ a: 1 }}</p>;', 'no se puede dibujar'],
      [
        'const A = () => { const [a, s] = useState(false); if (a) useState(1); return <button onClick={() => s(true)}>x</button>; };',
        'unos dibujos',
      ],
      ['const A = () => <div onClick={() => {}}>x</div>;', 'no es un button'],
    ] as const)
      expect(r(src, "pantalla(<A />).pulsa('x')"), src).toContain(want);
    expect(r('const A = () => (\n  <p>\n    {nada}\n  </p>\n);', 'pantalla(<A />)')).toMatch(/^! 3:/);
  });
  it('aria-* conserva el false', () =>
    expect(
      r('const A = () => <button aria-pressed={false} disabled={false}>x</button>;', 'pantalla(<A />).html()'),
    ).toBe('<button aria-pressed="false">x</button>'));
  it('lo dibujado nunca lleva código', () =>
    expect(
      r(
        'const A = () => <div onclick="x()"><a href="javascript:x()">{"<script>"}</a><script>x</script></div>;',
        'pantalla(<A />).html()',
      ),
    ).toBe('<div><a>&lt;script&gt;</a></div>'));
});
