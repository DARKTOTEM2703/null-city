import { describe, expect, it } from 'vitest';
import { execute } from './run';
const j = (src: string, call?: string, input: string[] = []) => { const r = execute('java', src, call, input); return r.error ? `! ${r.error.line}: ${r.error.message}` : r.shown; };
const js = (src: string, call?: string) => { const r = execute('js', src, call); return r.error ? `! ${r.error.line}: ${r.error.message}` : r.shown; };

describe('Java pequeño', () => {
  it('programa con main, tipos y formato', () => {
    expect(j('public class Main { public static void main(String[] args) { int a = 7, b = 2; double c = a / b; System.out.println(a / b + " " + c + " " + 7 / 2.0 + " " + (int) 3.9 + " " + a % b); System.out.printf("%.2f|%5d|%s%n", 3.14159, 42, "x"); } }')).toBe('3 3.0 3.5 3 1\n3.14|   42|x');
    expect(j('char c = \'a\'; c++; System.out.println(c); int n = \'a\' + 1; System.out.println(n); System.out.println("Hola".charAt(0) + "!");')).toBe('b\n98\nH!');
  });
  it('ciclos, switch y arreglos', () => {
    expect(j('int f(int n){ int s=0; for(int i=1;i<=n;i++){ if(i%2==0) continue; if(i>7) break; s+=i; } return s; }', 'f(20)')).toBe('16');
    expect(j('String d(int n){ return switch(n){ case 1, 7 -> "fin"; case 2 -> { yield "lunes"; } default -> "otro"; }; }', 'd(1)+d(2)+d(3)')).toBe('finlunesotro');
    expect(j('int v(int n){ int r=0; switch(n){ case 1: r+=1; case 2: r+=2; break; default: r=9; } return r; }', 'v(1)*100+v(2)*10+v(3)')).toBe('329');
    expect(j('int[] a={3,1,2}; int[][] g=new int[2][3]; g[1][2]=5; Arrays.sort(a); for(int x: a) System.out.print(x); System.out.print(g[1][2]+g.length+g[0].length);')).toBe('12310');
  });
  it('clases, herencia, interfaces, records y enums', () => {
    const src = 'interface Voz { String di(); default String dos(){ return di()+di(); } } abstract class A implements Voz { protected String n; A(String n){ this.n=n; } abstract int p(); public String toString(){ return n+p(); } } class G extends A { G(){ super("gato"); } int p(){ return 4; } @Override public String di(){ return "miau"; } } record P(int x,int y){ int sum(){ return x+y; } } enum E { ON, OFF }';
    expect(j(src, 'new G() + new G().dos() + new P(1,2) + new P(1,2).equals(new P(1,2)) + new P(3,4).sum() + E.ON')).toBe('gato4miaumiauP[x=1, y=2]true7ON');
  });
  it('colecciones, lambdas, streams y Optional', () => {
    const src = 'record T(String z,int w){} List<T> ts = List.of(new T("a",3),new T("b",9),new T("a",5));';
    expect(j(src, 'ts.stream().filter(t -> t.w() > 3).map(T::z).collect(Collectors.joining(","))')).toBe('b,a');
    expect(j(src, 'ts.stream().collect(Collectors.groupingBy(T::z, Collectors.counting()))')).toBe('{a=2, b=1}');
    expect(j(src, 'ts.stream().sorted(Comparator.comparing(T::w).reversed()).map(t -> t.w()).toList()')).toBe('[9, 5, 3]');
    expect(j(src, 'ts.stream().mapToInt(T::w).sum() + ts.stream().mapToInt(T::w).max().getAsInt()')).toBe('26');
    expect(j('Map<String,Integer> m = new HashMap<>(); for (String s : "a b a".split(" ")) m.merge(s, 1, Integer::sum);', 'm.get("a") + m.getOrDefault("z", 0)')).toBe('2');
    expect(j('Optional<String> o = Optional.ofNullable(null);', 'o.map(String::toUpperCase).orElse("nada")')).toBe('nada');
    expect(j('Function<Integer,Integer> d = x -> x * 2;', 'd.andThen(x -> x + 1).apply(5)')).toBe('11');
    expect(j('Deque<Integer> p = new ArrayDeque<>(); p.push(1); p.push(2); Queue<Integer> q = new LinkedList<>(List.of(5)); ', 'p.pop() + q.size()')).toBe('3');
    expect(j('', 'LocalDate.of(2024, 1, 31).plusMonths(1)')).toBe('2024-02-29');
  });
  it('excepciones y Scanner', () => {
    const src = 'class SinLuz extends RuntimeException { SinLuz(String m){ super(m); } } String f(String s){ try { int n = Integer.parseInt(s); if (n < 0) throw new SinLuz("neg"); return "ok" + 10 / n; } catch (NumberFormatException e) { return "nan"; } catch (SinLuz | ArithmeticException e) { return e.getMessage(); } finally { System.out.print("."); } }';
    expect(j(src, 'f("5") + f("x") + f("-1") + f("0")')).toBe('ok2nanneg/ by zero');
    expect(j('Scanner in = new Scanner(System.in); int n = in.nextInt(); in.nextLine(); String s = in.nextLine(); System.out.println(s + n);', undefined, ['4', 'hola'])).toBe('hola4');
  });
  it('explica los errores en español y con su línea', () => {
    for (const [src, want] of [
      ['int x = 5\nint y = 2;', '! 1: Falta un punto y coma'], ['int x = "a";', 'Esperaba int y llegó String'], ['int x = 2.5;', 'no guarda decimales'], ['String s = "a;', 'sin cerrar'], ['int x = y;', 'No existe nada llamado y'], ['while (true) { }', 'nunca termina'],
      ['int f(int n){ if(n>0) return 1; } int z = f(0);', 'sin return'], ['int f(int n){ return f(n); } int z = f(1);', 'sin parar'], ['int[] a = {1}; int b = a[1];', 'ArrayIndexOutOfBoundsException: Index 1'], ['String a = "x"; if (a == "x") { }', '.equals()'], ['final int a = 1; a = 2;', 'es final'], ['String s = null; s.length();', 'NullPointerException'],
      ['interface I { void a(); } class C implements I { }', 'le falta escribir el método a()'], ['class C { private int x = 1; } int y = new C().x;', 'es privado'], ['List<Integer> l = List.of(1); l.add(2);', 'UnsupportedOperationException'], ['int x = 1; int x = 2;', 'Ya existe'], ['void f(){ } int x = f();', 'void'], ['x + 1;', 'no hace nada'], ['if (1) { }', 'verdadero o falso'],
    ] as const) expect(j(src), src).toContain(want);
  });
});
describe('JavaScript pequeño', () => {
  it('datos, funciones y textos', () => {
    expect(js('const t=[{n:"a",v:3},{n:"b",v:9}]; const {n, ...r} = {n:1}', '1')).toContain('!');
    expect(js('const t=[{n:"a",v:3},{n:"b",v:9}]; const f=({n,v})=>`${n}:${v > 5 ? "alto" : "bajo"}`;', 't.map(f).join(" ")')).toBe('a:bajo b:alto');
    expect(js('const o={a:1,b:{c:2}}; const p={...o,a:5};', 'JSON.stringify(p) + o.a + (o.x?.y ?? "no") + typeof o.z')).toBe('{"a":5,"b":{"c":2}}1noundefined');
    expect(js('function cuenta(){ let n=0; return { mas(){ n++; return n } } } const c=cuenta(); c.mas();', 'c.mas()')).toBe('2');
    expect(js('const m = new Map(); for (const [k,v] of Object.entries({a:1,b:2})) m.set(k, v*2);', '[...m.values()].reduce((a,b)=>a+b, 0)')).toBe('6');
    expect(js('class A { constructor(n){ this.n=n } hola(){ return "hola " + this.n } } class B extends A { constructor(){ super("b") } }', 'new B().hola()')).toBe('hola b');
  });
  it('promesas y errores', () => {
    expect(js('const dato = async (x) => { if (!x) throw new Error("vacío"); return x * 2 }; async function f(x){ try { const v = await dato(x); return v } catch (e) { return e.message } }', 'Promise.all([f(2), f(0)])')).toBe("[4, 'vacío']");
    expect(js('const x = 1; x = 2;')).toContain('es const'); expect(js('const a = null; a.b;')).toContain('!'); expect(js('let a = null; let c = a.b;')).toContain('No se puede leer «b» de null');
  });
  it('TypeScript: lee los tipos y sigue', () => {
    expect(js('interface T { id: number; tags?: string[] }\ntype R = { ok: true; v: T } | { ok: false; e: string };\nfunction f(r: R): string { return r.ok ? String(r.v.id) : r.e }\nconst g = <T,>(x: T): T => x;'.split('\n').slice(0, 3).join('\n'), 'f({ ok: false, e: "no" }) + f({ ok: true, v: { id: 3 } })')).toBe('no3');
  });
});
