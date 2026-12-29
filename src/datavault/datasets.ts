// Conjuntos de datos ficticios y deterministas para Data Vault.
// Validar contra varios conjuntos evita aprobar respuestas copiadas a mano.

export type Product = { id: number; name: string; category: string; stock: number; price_cents: number };
export type Order = { id: number; product_id: number; quantity: number; customer: string; status: string };
export type Dataset = { id: string; products: Product[]; orders: Order[] };
export type ZeroStock = 'some' | 'none' | 'all';

const NAMES = [
  'Teclado neon',
  'Cable de datos',
  'Terminal portátil',
  'Mouse óptico',
  'Hub USB',
  'Monitor curvo',
  'Auriculares glitch',
  'Lámpara cian',
  'Router Nova',
  'Cámara web',
  'Disco externo',
  'Micrófono pixel',
  'Base refrigerante',
  'Batería solar',
  'Lector de tarjetas',
  'Adaptador HDMI',
  'Altavoz lluvia',
  'Mochila táctica',
  'Cargador rápido',
  'Pantalla de bolsillo',
];
const CATEGORIES = ['perifericos', 'accesorios', 'equipos', 'audio'];
const CUSTOMERS = ['ana', 'luis', 'sofia', 'marco', 'ines'];
const STATUSES = ['paid', 'pending', 'cancelled'];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Datos visibles y estables que el jugador explora en el almacén. */
export const canonicalDataset: Dataset = {
  id: 'canonical',
  products: [
    { id: 1, name: 'Teclado neon', category: 'perifericos', stock: 12, price_cents: 5499 },
    { id: 2, name: 'Cable de datos', category: 'accesorios', stock: 0, price_cents: 899 },
    { id: 3, name: 'Terminal portátil', category: 'equipos', stock: 4, price_cents: 22999 },
    { id: 4, name: 'Mouse óptico', category: 'perifericos', stock: 0, price_cents: 3299 },
    { id: 5, name: 'Hub USB', category: 'accesorios', stock: 25, price_cents: 1999 },
    { id: 6, name: 'Monitor curvo', category: 'equipos', stock: 2, price_cents: 89900 },
  ],
  orders: [
    { id: 1, product_id: 1, quantity: 2, customer: 'ana', status: 'paid' },
    { id: 2, product_id: 3, quantity: 1, customer: 'luis', status: 'paid' },
    { id: 3, product_id: 1, quantity: 1, customer: 'luis', status: 'pending' },
    { id: 4, product_id: 5, quantity: 4, customer: 'ana', status: 'paid' },
    { id: 5, product_id: 3, quantity: 2, customer: 'sofia', status: 'cancelled' },
  ],
};

export function makeDataset(seed: number, zero: ZeroStock = 'some'): Dataset {
  const rnd = mulberry32(seed);
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const names = [...NAMES].sort(() => rnd() - 0.5).slice(0, 5 + Math.floor(rnd() * 6));
  const products = names.map((name, i): Product => {
    let stock = Math.floor(rnd() * 31);
    if (zero === 'all') stock = 0;
    else if (zero === 'none') stock = 1 + (stock % 30);
    else if (rnd() < 0.3) stock = 0;
    return { id: i + 1, name, category: pick(CATEGORIES), stock, price_cents: 500 + Math.floor(rnd() * 90000) };
  });
  const count = 3 + Math.floor(rnd() * 6);
  const orders = Array.from({ length: count }, (_, i): Order => ({
    id: i + 1,
    product_id: pick(products).id,
    quantity: 1 + Math.floor(rnd() * 4),
    customer: pick(CUSTOMERS),
    status: pick(STATUSES),
  }));
  return { id: `seed-${seed}-${zero}`, products, orders };
}

/** El primero es el visible; los demás varían tamaño, valores y casos límite (vacío, todo agotado). */
export function validationDatasets(seed: number): Dataset[] {
  return [
    canonicalDataset,
    makeDataset(seed),
    makeDataset(seed + 1),
    makeDataset(seed + 2, 'none'),
    makeDataset(seed + 3, 'all'),
  ];
}

const lit = (v: string | number) => (typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`);

export function datasetSql(ds: Dataset): string {
  const products = ds.products
    .map((p) => `(${[p.id, lit(p.name), lit(p.category), p.stock, p.price_cents].join(',')})`)
    .join(',');
  const orders = ds.orders
    .map((o) => `(${[o.id, o.product_id, o.quantity, lit(o.customer), lit(o.status)].join(',')})`)
    .join(',');
  return `CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, category TEXT NOT NULL, stock INTEGER NOT NULL, price_cents INTEGER NOT NULL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, customer TEXT NOT NULL, status TEXT NOT NULL);
INSERT INTO products VALUES ${products};
INSERT INTO orders VALUES ${orders};`;
}
