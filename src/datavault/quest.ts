// Reto SQL dentro del café. Datos y reglas puras: sin React ni Phaser.
// La idea central: el resultado de la consulta se ve en el mundo. Cada fila devuelta enciende su caja.
import type { Row } from '../labs/sqlChallenges';
import { canonicalDataset } from './datasets';

/** Base de cada caja sobre la lona de entrega, en medio del café (900×500). */
export const CRATES = canonicalDataset.products.map((p, i) => ({
  id: p.id,
  x: [334, 455, 559, 343, 444, 566][i],
  y: [326, 320, 327, 395, 391, 394][i],
}));
/** La pantalla está sobre la barra; se usa desde el piso, enfrente. */
export const CONSOLE_AT = { x: 700, y: 190 } as const;

export type Lit = { order: number; label: string };
/** Resultado visible: qué cajas se encienden, en qué orden y con qué etiqueta. */
export function litCrates(rows: Row[]): Map<number, Lit> {
  const lit = new Map<number, Lit>();
  rows.forEach((row, i) => {
    const entries = Object.entries(row);
    const hit = canonicalDataset.products.find(
      (p) =>
        !lit.has(p.id) &&
        entries.length > 0 &&
        entries.every(([k, v]) => k in p && String(p[k as keyof typeof p]) === String(v)),
    );
    if (hit) lit.set(hit.id, { order: i + 1, label: entries.map(([, v]) => String(v)).join(' · ') });
  });
  return lit;
}

/** Un trozo de la consulta y lo que significa, en palabras simples. */
export type Part = { code: string; means: string };
/** Antes de cada petición: un ejemplo resuelto y el mismo patrón con un hueco. Nunca con la respuesta de la petición. */
export type Lesson = {
  demo: { say: string; parts: Part[]; saw: string };
  fill: { say: string; before: string; answer: string; after: string; strict: boolean; win: string };
};
export const demoSql = (l: Lesson) => l.demo.parts.map((p) => p.code).join(' ');
export const fillSql = (l: Lesson, blank = l.fill.answer) => `${l.fill.before}${blank}${l.fill.after}`;

export type Ask = {
  id: string;
  kind: 'guided' | 'individual';
  /** Nombre corto del tema, para la bitácora. */
  topic: string;
  /** Lo que pide Tía Pixel. */
  say: string;
  /** Qué hay que escribir, sin rodeos. */
  task: string;
  lesson?: Lesson;
  /** Palabra SQL que se desbloquea al resolverlo. */
  unlocks: string[];
  predict?: boolean;
  /** Qué se logró, en palabras simples. */
  win: string;
  hints: string[];
  reference: string;
  /** strict: columnas y orden exactos, comprobados con varios almacenes distintos. */
  strict: boolean;
};

const SHOW = 'Muestra esta etiqueta';
const GUIDED: Ask[] = [
  {
    id: 'nombres',
    kind: 'guided',
    topic: 'Ver una etiqueta',
    unlocks: ['SELECT', 'FROM'],
    lesson: {
      demo: {
        say: 'Mira cómo le pregunto yo. Quiero saber de qué tipo es cada cosa.',
        parts: [
          { code: 'SELECT category', means: SHOW },
          { code: 'FROM products', means: 'de todas las cajas' },
        ],
        saw: 'Cada caja contestó con su category. Eso fue todo.',
      },
      fill: {
        say: 'Ahora el precio. Escribe en el hueco la etiqueta price_cents.',
        before: 'SELECT ',
        answer: 'price_cents',
        after: ' FROM products',
        strict: false,
        win: 'Eso. Cambiaste la etiqueta y cambió la respuesta.',
      },
    },
    say: 'Ahora tú: pregúntale cómo se llama cada cosa.',
    task: 'Escribe la pregunta completa. Debe mostrar name de todas las cajas.',
    win: 'Le preguntaste algo y contestó con todos los nombres.',
    hints: ['Es igual al ejemplo, pero con la etiqueta name.', 'Escribe: SELECT name FROM products'],
    reference: 'SELECT name FROM products',
    strict: false,
  },
  {
    id: 'existencias',
    kind: 'guided',
    topic: 'Ver varias etiquetas',
    unlocks: [','],
    lesson: {
      demo: {
        say: 'También puedo pedir dos cosas a la vez. Fíjate en la coma.',
        parts: [
          { code: 'SELECT name, category', means: 'Muestra estas dos, separadas con coma' },
          { code: 'FROM products', means: 'de todas las cajas' },
        ],
        saw: 'Dos etiquetas por caja: el nombre y el tipo.',
      },
      fill: {
        say: 'Haz que muestren el nombre y el precio. El precio es price_cents.',
        before: 'SELECT name, ',
        answer: 'price_cents',
        after: ' FROM products',
        strict: false,
        win: 'Bien. La coma separa, y puedes poner las que quieras.',
      },
    },
    say: 'Ahora tú: ¿cómo se llama cada cosa y cuántas quedan?',
    task: 'Debe mostrar name y stock de todas las cajas. Agrega lo que falta a tu pregunta anterior.',
    win: 'Ahora cada caja dice dos cosas: su nombre y cuántas quedan.',
    hints: ['Después de name escribe una coma y stock.', 'SELECT name, stock FROM products'],
    reference: 'SELECT name, stock FROM products',
    strict: false,
  },
  {
    id: 'agotados',
    kind: 'guided',
    topic: 'Quedarte solo con algunas',
    unlocks: ['WHERE'],
    predict: true,
    lesson: {
      demo: {
        say: 'No siempre quiero verlas todas. Mira cómo pido solo la que tiene 12.',
        parts: [
          { code: 'SELECT name', means: SHOW },
          { code: 'FROM products', means: 'de las cajas' },
          { code: 'WHERE stock = 12', means: 'solo donde queden 12' },
        ],
        saw: 'Solo contestó una. WHERE apagó las demás.',
      },
      fill: {
        say: 'Enciende la caja donde quedan 25. ¿Qué número va en el hueco?',
        before: 'SELECT name FROM products WHERE stock = ',
        answer: '25',
        after: '',
        strict: false,
        win: 'Exacto. WHERE es la condición que debe cumplir la caja.',
      },
    },
    say: 'Ahora tú: enciende solo las cajas vacías.',
    task: 'Debe mostrar name solo donde no queda nada. Vacía significa stock = 0.',
    win: 'WHERE apagó todo lo que no servía. Quedaron solo las vacías.',
    hints: ['WHERE va al final, después de products.', 'Agrega: WHERE stock = 0'],
    reference: 'SELECT name FROM products WHERE stock = 0',
    strict: false,
  },
  {
    id: 'urgentes',
    kind: 'guided',
    topic: 'Filtrar y ordenar',
    unlocks: ['ORDER BY'],
    lesson: {
      demo: {
        say: 'Lo último: el orden. Mira los números que salen en las cajas.',
        parts: [
          { code: 'SELECT name, stock', means: 'Muestra nombre y cuántas quedan' },
          { code: 'FROM products', means: 'de las cajas' },
          { code: 'WHERE stock > 3', means: 'donde queden más de 3' },
          { code: 'ORDER BY stock, name', means: 'de menos a más; si empatan, por nombre' },
        ],
        saw: 'La 1 es la que menos tiene. ORDER BY decide quién va primero.',
      },
      fill: {
        say: 'Las mismas cajas, pero en orden alfabético: ordénalas por name.',
        before: 'SELECT name, stock FROM products WHERE stock > 3 ORDER BY ',
        answer: 'name',
        after: '',
        strict: true,
        win: 'Mismas cajas, otro orden. Mira cómo cambiaron los números.',
      },
    },
    say: 'Ahora tú: lo que se está acabando, primero lo más urgente.',
    task: 'Debe mostrar name y stock donde queden menos de 5, de menos a más. Si empatan, por name.',
    win: 'Filtraste y ordenaste. Los números dicen qué resolver primero.',
    hints: ['Pide name y stock.', 'Menos de 5 se escribe stock < 5.', 'Al final: ORDER BY stock, name'],
    reference: 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name',
    strict: true,
  },
];
const SOLO: Record<'owner' | 'guest', Ask> = {
  owner: {
    id: 'solo-existencias',
    kind: 'individual',
    topic: 'Mi pregunta completa',
    say: 'Último favor, y este va por tu cuenta: ¿de qué tengo bastante?',
    task: 'Debe mostrar name y category donde queden más de 10, en orden alfabético. Todo lo que necesitas está en tu bitácora.',
    unlocks: [],
    win: 'Eso lo escribiste tú, de principio a fin.',
    hints: ['Más de 10 se escribe stock > 10.', 'Orden alfabético es ORDER BY name.'],
    reference: 'SELECT name, category FROM products WHERE stock > 10 ORDER BY name',
    strict: true,
  },
  guest: {
    id: 'solo-baratos',
    kind: 'individual',
    topic: 'Mi pregunta completa',
    say: 'Último favor, y este va por tu cuenta: ¿qué es lo más barato?',
    task: 'Debe mostrar name y price_cents donde el precio sea menor que 5000, de lo más barato a lo más caro. Todo lo que necesitas está en tu bitácora.',
    unlocks: [],
    win: 'Eso lo escribiste tú, de principio a fin.',
    hints: ['Menos de 5000 se escribe price_cents < 5000.', 'Al final: ORDER BY price_cents, name'],
    reference: 'SELECT name, price_cents FROM products WHERE price_cents < 5000 ORDER BY price_cents, name',
    strict: true,
  },
};
export const asksFor = (slot: 'owner' | 'guest'): Ask[] => [...GUIDED, SOLO[slot]];

const ids = (rows: Row[]) => [...litCrates(rows).keys()];
const cols = (rows: Row[]) => (rows[0] ? Object.keys(rows[0]) : []);

/** null si la respuesta sirve; si no, lo que diría Tía Pixel al ver las cajas. */
export function react(got: Row[], want: Row[], strict: boolean): string | null {
  const g = ids(got),
    w = ids(want);
  if (!got.length) return 'No se encendió ninguna. Le pediste algo que nadie cumple.';
  if (!g.length) return 'Contestó algo, pero no son cajas de aquí. Pide las etiquetas tal cual, sin cuentas.';
  const missing = w.filter((id) => !g.includes(id)).length,
    extra = g.filter((id) => !w.includes(id)).length;
  if (extra && !missing)
    return extra === 1 ? 'Casi. Se encendió una caja de más.' : `Se encendieron ${extra} cajas de más.`;
  if (missing && !extra) return missing === 1 ? 'Casi. Falta una caja.' : `Faltan ${missing} cajas por encender.`;
  if (missing) return 'Esas no son. Revisa la condición después de WHERE.';
  const gc = cols(got),
    wc = cols(want);
  const lacking = wc.find((c) => !gc.includes(c));
  if (lacking) return `Las cajas son esas, pero me falta ver «${lacking}».`;
  if (!strict) return null;
  if (gc.length > wc.length) return 'Las cajas son esas, pero me enseñas etiquetas que no pedí.';
  if (gc.join() !== wc.join()) return `Son las etiquetas correctas, pero las pedí así: ${wc.join(', ')}.`;
  if (g.join() !== w.join()) return 'Las cajas son esas, pero no en ese orden. Mira los números.';
  return null;
}

/** Traduce los errores más comunes de PostgreSQL a una frase útil. */
export function explainError(error: string, labels = 'name, category, stock y price_cents', home = 'products'): string {
  const pick = (re: RegExp) => error.match(re)?.[1];
  const column = pick(/column "([^"]+)" does not exist/),
    table = pick(/relation "([^"]+)" does not exist/),
    near = pick(/syntax error at or near "([^"]+)"/);
  if (column) return `No hay ninguna etiqueta llamada «${column}». Tenemos: ${labels}.`;
  if (table) return `No conozco «${table}». Aquí todo está en ${home}.`;
  if (near) return `La pantalla se atoró en «${near}». Revisa esa parte: puede sobrar o faltar algo justo antes.`;
  if (/unterminated quoted string/.test(error))
    return 'Hay una comilla sin pareja. Abre y cierra cada texto con comilla simple.';
  if (/end of input/.test(error)) return 'Te quedaste a media pregunta. Falta algo al final.';
  if (/límite de/.test(error)) return 'La pantalla se cansó de pensar. Pregunta algo más corto.';
  if (/no está permitida|Solo se permiten/.test(error))
    return 'Esta pantalla solo contesta preguntas; no deja borrar ni cambiar nada. Empieza con SELECT.';
  return error;
}

const key = (playerId: string) => `nullcity:datavault:quest:${playerId}`;
export type QuestSave = { opened: number[]; ask: number };
export function loadQuest(playerId: string): QuestSave {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as QuestSave | null;
    if (v && Array.isArray(v.opened) && Number.isInteger(v.ask) && v.ask >= 0 && v.ask <= GUIDED.length)
      return { opened: v.opened.filter((n) => CRATES.some((c) => c.id === n)), ask: v.ask };
  } catch {
    /* se empieza de cero */
  }
  return { opened: [], ask: 0 };
}
export const saveQuest = (playerId: string, save: QuestSave | null) => {
  try {
    if (save) localStorage.setItem(key(playerId), JSON.stringify(save));
    else localStorage.removeItem(key(playerId));
  } catch {
    /* sin almacenamiento sigue en memoria */
  }
};
