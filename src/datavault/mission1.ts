// Misión 1 de Data Vault: "Estantes vacíos". Contenido declarativo.
// Es práctica narrativa; no aprueba niveles de campaña ni concede dominio.

export type Challenge = {
  id: string;
  title: string;
  /** Lo que pide Tía Pixel, en lenguaje de negocio. */
  request: string;
  /** Pistas para quien analiza: qué columnas, qué filtro, qué orden. */
  analysis: { columns: string; filter: string; order: string };
  reference: string;
};

export const mission1 = {
  id: 'datavault-1',
  npc: 'Tía Pixel',
  title: 'Estantes vacíos',
  problem:
    'El café perdió la cuenta del almacén: las luces de reposición están apagadas y nadie sabe qué se agotó. Tía Pixel guarda todo en una base de datos y no sabe preguntarle nada.',
  coop1: {
    id: 'agotados',
    title: 'Qué se agotó',
    request: 'Lista el nombre de los productos que ya no tienen existencias, en orden alfabético.',
    analysis: { columns: 'name', filter: 'stock = 0', order: 'name' },
    reference: 'SELECT name FROM products WHERE stock = 0 ORDER BY name',
  } satisfies Challenge,
  coop2: {
    id: 'por-agotarse',
    title: 'Qué está por agotarse',
    request:
      'Muestra el nombre y las existencias de lo que tiene menos de 5 unidades. Primero lo que menos tiene; si empatan, por nombre.',
    analysis: { columns: 'name, stock', filter: 'stock < 5', order: 'stock, name' },
    reference: 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name',
  } satisfies Challenge,
  solo: {
    owner: {
      id: 'solo-existencias',
      title: 'Variante individual · existencias altas',
      request: 'Muestra name y category de los productos con más de 10 unidades, en orden alfabético por nombre.',
      analysis: { columns: 'name, category', filter: 'stock > 10', order: 'name' },
      reference: 'SELECT name, category FROM products WHERE stock > 10 ORDER BY name',
    } satisfies Challenge,
    guest: {
      id: 'solo-baratos',
      title: 'Variante individual · precios bajos',
      request:
        'Muestra name y price_cents de los productos que cuestan menos de 5000 centavos, del más barato al más caro (empate por nombre).',
      analysis: { columns: 'name, price_cents', filter: 'price_cents < 5000', order: 'price_cents, name' },
      reference: 'SELECT name, price_cents FROM products WHERE price_cents < 5000 ORDER BY price_cents, name',
    } satisfies Challenge,
  },
  predictions: {
    columns: {
      question: '¿Cuántas columnas devolverá SELECT name, stock FROM products?',
      options: ['1', '2', 'Todas las de la tabla'],
      answer: 1,
    },
    filter: {
      question: 'Con WHERE stock = 0, ¿qué filas se quedan?',
      options: ['Las que tienen existencias', 'Solo las agotadas', 'Todas, WHERE no filtra'],
      answer: 1,
    },
  },
  guided: {
    select: ['SELECT * FROM products', 'SELECT name, stock FROM products'],
    where: ['SELECT name, stock FROM products WHERE stock = 0', 'SELECT name, stock FROM products ORDER BY stock DESC'],
  },
} as const;
