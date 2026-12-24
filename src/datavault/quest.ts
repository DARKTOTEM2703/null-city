// Reto SQL dentro del café. Datos y reglas puras: sin React ni Phaser.
// La idea central: el resultado de la consulta se ve en el mundo. Cada fila devuelta enciende su caja.
import type { Row } from '../labs/sqlChallenges';
import { canonicalDataset } from './datasets';

/** Posición de los pies de cada caja en el piso del café (900×500). */
export const CRATES = canonicalDataset.products.map((p, i) => ({ id: p.id, x: 290 + (i % 3) * 160, y: i < 3 ? 325 : 395 }));
export const CONSOLE_AT = { x: 745, y: 300 } as const;

export type Lit = { order: number; label: string };
/** Resultado visible: qué cajas se encienden, en qué orden y con qué etiqueta. */
export function litCrates(rows: Row[]): Map<number, Lit> {
  const lit = new Map<number, Lit>();
  rows.forEach((row, i) => {
    const entries = Object.entries(row);
    const hit = canonicalDataset.products.find(
      (p) => !lit.has(p.id) && entries.length > 0 && entries.every(([k, v]) => k in p && String(p[k as keyof typeof p]) === String(v)),
    );
    if (hit) lit.set(hit.id, { order: i + 1, label: entries.map(([, v]) => String(v)).join(' · ') });
  });
  return lit;
}

export type Ask = {
  id: string;
  kind: 'guided' | 'individual';
  /** Lo que pide Tía Pixel. */
  say: string;
  /** Una sola idea nueva, en una frase. */
  tip: string;
  /** Palabra SQL que se desbloquea al resolverlo. */
  unlocks: string[];
  starter?: string;
  predict?: boolean;
  /** Qué se logró, en palabras simples. */
  win: string;
  hints: string[];
  reference: string;
  /** strict: columnas y orden exactos, comprobados con varios almacenes distintos. */
  strict: boolean;
};

const GUIDED: Ask[] = [
  { id: 'nombres', kind: 'guided', say: 'A ver, pregúntale cómo se llama cada cosa.', tip: 'SELECT dice qué etiqueta quieres ver. FROM dice de dónde. Ya te la dejé escrita: solo pregunta.', unlocks: ['SELECT', 'FROM'], starter: 'SELECT name FROM products', win: 'Le preguntaste algo y contestó con todos los nombres.', hints: ['Escribe: SELECT name FROM products'], reference: 'SELECT name FROM products', strict: false },
  { id: 'existencias', kind: 'guided', say: 'Bien. ¿Y cuántas quedan de cada una?', tip: 'Puedes pedir más de una etiqueta separándolas con una coma. La cantidad se llama stock.', unlocks: [','], win: 'Ahora cada caja dice dos cosas: su nombre y cuántas quedan.', hints: ['Después de name escribe una coma y stock.', 'SELECT name, stock FROM products'], reference: 'SELECT name, stock FROM products', strict: false },
  { id: 'agotados', kind: 'guided', say: 'Demasiadas cajas. Enciende solo las que están vacías.', tip: 'WHERE deja nada más las filas que cumplen algo. Vacía significa stock = 0.', unlocks: ['WHERE'], predict: true, win: 'WHERE apagó todo lo que no servía. Quedaron solo las vacías.', hints: ['WHERE va al final, después de products.', 'Agrega: WHERE stock = 0'], reference: 'SELECT name FROM products WHERE stock = 0', strict: false },
  { id: 'urgentes', kind: 'guided', say: 'Ahora lo que se está acabando: menos de 5. Primero lo más urgente.', tip: 'ORDER BY acomoda el resultado de menor a mayor. Si hay empate, agrega otra etiqueta: ORDER BY stock, name.', unlocks: ['ORDER BY'], win: 'Filtraste y ordenaste. Los números dicen qué resolver primero.', hints: ['Pide name y stock.', 'Menos de 5 se escribe stock < 5.', 'Al final: ORDER BY stock, name'], reference: 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name', strict: true },
];
const SOLO: Record<'owner' | 'guest', Ask> = {
  owner: { id: 'solo-existencias', kind: 'individual', say: 'Último favor, y este va por tu cuenta: nombre y categoría de lo que tenga más de 10, en orden alfabético.', tip: 'Ya tienes todas las palabras que necesitas. La categoría se llama category.', unlocks: [], win: 'Eso lo escribiste tú, de principio a fin.', hints: ['Más de 10 se escribe stock > 10.', 'Orden alfabético es ORDER BY name.'], reference: 'SELECT name, category FROM products WHERE stock > 10 ORDER BY name', strict: true },
  guest: { id: 'solo-baratos', kind: 'individual', say: 'Último favor, y este va por tu cuenta: nombre y precio de lo que cueste menos de 5000, de lo más barato a lo más caro.', tip: 'Ya tienes todas las palabras que necesitas. El precio se llama price_cents.', unlocks: [], win: 'Eso lo escribiste tú, de principio a fin.', hints: ['Menos de 5000 se escribe price_cents < 5000.', 'Al final: ORDER BY price_cents, name'], reference: 'SELECT name, price_cents FROM products WHERE price_cents < 5000 ORDER BY price_cents, name', strict: true },
};
export const asksFor = (slot: 'owner' | 'guest'): Ask[] => [...GUIDED, SOLO[slot]];

const ids = (rows: Row[]) => [...litCrates(rows).keys()];
const cols = (rows: Row[]) => (rows[0] ? Object.keys(rows[0]) : []);

/** null si la respuesta sirve; si no, lo que diría Tía Pixel al ver las cajas. */
export function react(got: Row[], want: Row[], strict: boolean): string | null {
  const g = ids(got), w = ids(want);
  if (!got.length) return 'No se encendió ninguna. Le pediste algo que nadie cumple.';
  if (!g.length) return 'Contestó algo, pero no son cajas de aquí. Pide las etiquetas tal cual, sin cuentas.';
  const missing = w.filter((id) => !g.includes(id)).length, extra = g.filter((id) => !w.includes(id)).length;
  if (extra && !missing) return extra === 1 ? 'Casi. Se encendió una caja de más.' : `Se encendieron ${extra} cajas de más.`;
  if (missing && !extra) return missing === 1 ? 'Casi. Falta una caja.' : `Faltan ${missing} cajas por encender.`;
  if (missing) return 'Esas no son. Revisa la condición después de WHERE.';
  const gc = cols(got), wc = cols(want);
  const lacking = wc.find((c) => !gc.includes(c));
  if (lacking) return `Las cajas son esas, pero me falta ver «${lacking}».`;
  if (!strict) return null;
  if (gc.length > wc.length) return 'Las cajas son esas, pero me enseñas etiquetas que no pedí.';
  if (gc.join() !== wc.join()) return `Son las etiquetas correctas, pero las pedí así: ${wc.join(', ')}.`;
  if (g.join() !== w.join()) return 'Las cajas son esas, pero no en ese orden. Mira los números.';
  return null;
}

/** Traduce los errores más comunes de PostgreSQL a una frase útil. */
export function explainError(error: string): string {
  const pick = (re: RegExp) => error.match(re)?.[1];
  const column = pick(/column "([^"]+)" does not exist/), table = pick(/relation "([^"]+)" does not exist/), near = pick(/syntax error at or near "([^"]+)"/);
  if (column) return `No hay ninguna etiqueta llamada «${column}». Tenemos: name, category, stock y price_cents.`;
  if (table) return `No conozco «${table}». Aquí todo está en products.`;
  if (near) return `La pantalla se atoró en «${near}». Revisa esa parte: puede sobrar o faltar algo justo antes.`;
  if (/end of input/.test(error)) return 'Te quedaste a media pregunta. Falta algo al final.';
  if (/límite de/.test(error)) return 'La pantalla se cansó de pensar. Pregunta algo más corto.';
  if (/no está permitida|Solo se permiten/.test(error)) return 'Esta pantalla solo contesta preguntas; no deja borrar ni cambiar nada. Empieza con SELECT.';
  return error;
}

const key = (playerId: string) => `nullcity:datavault:quest:${playerId}`;
export type QuestSave = { opened: number[]; ask: number };
export function loadQuest(playerId: string): QuestSave {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as QuestSave | null;
    if (v && Array.isArray(v.opened) && Number.isInteger(v.ask) && v.ask >= 0 && v.ask <= GUIDED.length) return { opened: v.opened.filter((n) => CRATES.some((c) => c.id === n)), ask: v.ask };
  } catch { /* se empieza de cero */ }
  return { opened: [], ask: 0 };
}
export const saveQuest = (playerId: string, save: QuestSave | null) => {
  try {
    if (save) localStorage.setItem(key(playerId), JSON.stringify(save));
    else localStorage.removeItem(key(playerId));
  } catch { /* sin almacenamiento sigue en memoria */ }
};
