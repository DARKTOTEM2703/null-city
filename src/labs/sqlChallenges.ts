// Retos SQL verificables en el navegador (PGlite, datos ficticios).
// Son práctica: no aprueban niveles de campaña ni otorgan monedas ni dominio.

export const sqlSeed = `
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, stock INTEGER NOT NULL, price_cents INTEGER NOT NULL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, customer TEXT NOT NULL, status TEXT NOT NULL);
INSERT INTO products VALUES
 (1,'Teclado neon','perifericos',12,5499),(2,'Cable de datos','accesorios',0,899),
 (3,'Terminal portátil','equipos',4,22999),(4,'Mouse óptico','perifericos',0,3299),
 (5,'Hub USB','accesorios',25,1999),(6,'Monitor curvo','equipos',2,89900);
INSERT INTO orders VALUES
 (1,1,2,'ana','paid'),(2,3,1,'luis','paid'),(3,1,1,'luis','pending'),
 (4,5,4,'ana','paid'),(5,3,2,'sofia','cancelled');
`;

export type SqlChallenge = {
  id: string;
  title: string;
  story: string;
  task: string;
  hints: string[];
  /** Consulta de referencia; el resultado esperado se calcula en la misma base. */
  reference: string;
};

export const sqlChallenges: SqlChallenge[] = [
  {
    id: 'q1-filter',
    title: '1 · Agotados',
    story: 'Tía Pixel necesita saber qué no puede vender hoy.',
    task: 'Lista el nombre de los productos sin existencias (stock = 0), ordenados por nombre.',
    hints: ['Necesitas SELECT, FROM y WHERE.', 'La condición es stock = 0.', 'Termina con ORDER BY name.'],
    reference: 'SELECT name FROM products WHERE stock = 0 ORDER BY name',
  },
  {
    id: 'q2-limit',
    title: '2 · Lo más caro',
    story: 'Nova quiere vigilar los tres artículos de mayor valor.',
    task: 'Devuelve name y price_cents de los 3 productos más caros, del más caro al más barato.',
    hints: ['ORDER BY price_cents DESC ordena de mayor a menor.', 'LIMIT 3 recorta el resultado.'],
    reference: 'SELECT name, price_cents FROM products ORDER BY price_cents DESC LIMIT 3',
  },
  {
    id: 'q3-group',
    title: '3 · Conteo por categoría',
    story: 'El inventario debe resumirse por categoría.',
    task: 'Devuelve category y cuántos productos hay en cada una (total), ordenado por category.',
    hints: ['COUNT(*) cuenta filas.', 'Agrupa con GROUP BY category.', 'Pon alias: COUNT(*) AS total.'],
    reference: 'SELECT category, COUNT(*) AS total FROM products GROUP BY category ORDER BY category',
  },
  {
    id: 'q4-having',
    title: '4 · Valor de inventario',
    story: 'Solo importan las categorías con más de 100000 centavos en existencias.',
    task: 'Devuelve category y SUM(stock * price_cents) como valor, solo si valor > 100000, ordenado por category.',
    hints: ['Un filtro sobre un agregado va en HAVING, no en WHERE.', 'HAVING SUM(stock * price_cents) > 100000.'],
    reference:
      'SELECT category, SUM(stock * price_cents) AS valor FROM products GROUP BY category HAVING SUM(stock * price_cents) > 100000 ORDER BY category',
  },
  {
    id: 'q5-join',
    title: '5 · Pedidos con nombre',
    story: 'Los pedidos solo guardan product_id; hay que mostrar el producto.',
    task: 'Devuelve id del pedido, name del producto y quantity, ordenado por id del pedido.',
    hints: ['Une orders con products: JOIN products p ON p.id = o.product_id.', 'Usa alias: orders o.'],
    reference: 'SELECT o.id, p.name, o.quantity FROM orders o JOIN products p ON p.id = o.product_id ORDER BY o.id',
  },
  {
    id: 'q6-left',
    title: '6 · Nunca pedidos',
    story: 'Producto que nadie pide es capital dormido.',
    task: 'Devuelve el nombre de los productos que no aparecen en ningún pedido, ordenado por nombre.',
    hints: ['LEFT JOIN conserva productos sin pedidos.', 'Las filas sin pedido tienen o.id IS NULL.'],
    reference:
      'SELECT p.name FROM products p LEFT JOIN orders o ON o.product_id = p.id WHERE o.id IS NULL ORDER BY p.name',
  },
];

export type Row = Record<string, unknown>;
export type Verdict = { ok: boolean; message: string };

const cell = (v: unknown): string =>
  v === null || v === undefined ? 'NULL' : typeof v === 'bigint' || typeof v === 'number' ? String(v) : String(v);

const asMatrix = (rows: Row[]): string[][] => rows.map((r) => Object.values(r).map(cell));

/** Compara por posición de columna (los alias no importan) y en orden de filas. */
export function compareRows(actual: Row[], expected: Row[]): Verdict {
  const a = asMatrix(actual);
  const e = asMatrix(expected);
  const aCols = actual[0] ? Object.keys(actual[0]).length : (e[0]?.length ?? 0);
  const eCols = e[0]?.length ?? aCols;
  if (a.length && aCols !== eCols) {
    return { ok: false, message: `Esperaba ${eCols} columna(s) y tu consulta devuelve ${aCols}.` };
  }
  if (a.length !== e.length) {
    return {
      ok: false,
      message: `Esperaba ${e.length} fila(s) y obtuviste ${a.length}. Revisa el filtro (WHERE/HAVING/LIMIT).`,
    };
  }
  for (let i = 0; i < e.length; i++) {
    if (a[i].join('\u0001') !== e[i].join('\u0001')) {
      return {
        ok: false,
        message: `La fila ${i + 1} no coincide. Revisa valores y ORDER BY (esperado: ${e[i].join(' | ')}).`,
      };
    }
  }
  return { ok: true, message: 'Correcto: tu resultado coincide con el esperado.' };
}

/** Los retos solo admiten lectura. */
export const isReadOnlyQuery = (sql: string): boolean => /^\s*(select|with)\b/i.test(sql);
