// «La puerta de al lado»: segunda parada de ciberseguridad. Datos y reglas puras, sin React ni Phaser.
// La idea central: haber entrado no da permiso para todo. Cada puerta debe revisar de quién es.
import { mulberry32 } from '../datavault/datasets';
import type { Line } from '../story/chapter1';
import { noteOf, progressStore, quoted, type DoorStop, type SqlStep, type Step } from './stop';

export type House = { id: number; owner: string; inside: string; can_delete: string; changed_at: string };
export const MINE = 1,
  NOVA = 3;
export const HOUSES: House[] = [
  { id: MINE, owner: 'tu', inside: 'tus fotos', can_delete: 'todos', changed_at: '02:11' },
  { id: 2, owner: 'sol', inside: 'receta secreta', can_delete: 'casa', changed_at: '19:40' },
  { id: NOVA, owner: 'nova', inside: 'carta sin enviar', can_delete: 'todos', changed_at: '02:11' },
  { id: 4, owner: 'pixel', inside: 'caja del café', can_delete: 'todos', changed_at: '02:11' },
  { id: 5, owner: 'bit', inside: 'doce calcetines', can_delete: 'todos', changed_at: '18:05' },
];
const TITLES: Record<number, string> = {
  1: 'Tu casa',
  2: 'Casa de Sol',
  3: 'Casa de Nova',
  4: 'Casa de Tía Pixel',
  5: 'Casa de Bit',
};
const PEEK: Record<number, string> = {
  1: 'Se abrió. Es la tuya: aquí no hay nada raro.',
  2: 'Se abrió. Sol guarda aquí su receta secreta. Ya no es tan secreta.',
  3: 'Se abrió. Hay una carta que Nova nunca envió. No era para ti.',
  4: 'Se abrió. Es el dinero del café. Nadie te preguntó quién eres.',
  5: 'Se abrió. Son calcetines. Varios son tuyos. Bit prefiere no hablar de eso.',
};

export const housesSql = (
  rows: House[],
) => `CREATE TABLE houses (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, inside TEXT NOT NULL UNIQUE, can_delete TEXT NOT NULL, changed_at TEXT NOT NULL);
INSERT INTO houses VALUES ${rows.map((h) => `(${h.id},${quoted(h.owner)},${quoted(h.inside)},${quoted(h.can_delete)},${quoted(h.changed_at)})`).join(',')};`;

/** Otras calles ficticias. Con cada semilla consecutiva la casa 4 es o no de Pixel, para que haga falta comprobar las dos cosas. */
export function makeHouses(seed: number): House[] {
  const rnd = mulberry32(seed);
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const things = ['agujas', 'botones', 'canicas', 'dados', 'estampas', 'faroles', 'globos'].sort(() => rnd() - 0.5);
  const others = ['tu', 'sol', 'nova', 'bit'].sort(() => rnd() - 0.5);
  // Pixel siempre tiene la 2; la 4 solo a veces.
  const owners = [others[0], 'pixel', others[1], seed % 2 ? 'pixel' : others[2], others[3], 'luz', 'rio'];
  // Siempre hay una casa que cumple solo una de las dos condiciones, y dos que cumplen ambas.
  const states = [
    ['todos', '02:11'],
    ['todos', '02:11'],
    ['todos', '18:05'],
    ['casa', '02:11'],
    ['casa', '19:40'],
    [pick(['todos', 'casa']), '21:30'],
    ['todos', pick(['02:11', '09:15'])],
  ].sort(() => rnd() - 0.5);
  return owners.map((owner, i) => ({
    id: i + 1,
    owner,
    inside: things[i],
    can_delete: states[i][0],
    changed_at: states[i][1],
  }));
}

const own = {
  kind: 'sql',
  own: true,
  id: 'p-rastro',
  topic: 'Seguir el rastro de un permiso',
  say: 'Este va por tu cuenta. ¿En qué casas alguien dejó que todos borraran, justo a las 02:11?',
  win: 'Tres casas en el mismo minuto. Tú dormías. Alguien más repartió ese permiso, y lo hizo seis minutos antes del apagón.',
  note: [
    'Los permisos cambian. Conviene revisar quién los cambió y a qué hora.',
    'AND sirve para pedir dos condiciones a la vez.',
  ],
} as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: {
    ...own,
    note: [...own.note],
    task: "Muestra owner y can_delete donde can_delete sea 'todos' y changed_at sea '02:11', en orden alfabético por owner.",
    hints: ["Une las dos condiciones: can_delete = 'todos' AND changed_at = '02:11'", 'Al final: ORDER BY owner'],
    reference:
      "SELECT owner, can_delete FROM houses WHERE can_delete = 'todos' AND changed_at = '02:11' ORDER BY owner",
  },
  guest: {
    ...own,
    note: [...own.note],
    task: "Muestra owner y changed_at donde changed_at sea '02:11' y can_delete sea 'todos', en orden alfabético por owner.",
    hints: ["Une las dos condiciones: changed_at = '02:11' AND can_delete = 'todos'", 'Al final: ORDER BY owner'],
    reference:
      "SELECT owner, changed_at FROM houses WHERE changed_at = '02:11' AND can_delete = 'todos' ORDER BY owner",
  },
};
const SHARED: Step[] = [
  {
    id: 'p-regla',
    kind: 'choice',
    topic: 'Entrar no es tener permiso',
    say: 'Entraste a casas ajenas con tu propia cuenta. Hay que arreglar las puertas. ¿Qué les pedimos?',
    options: [
      {
        text: 'Que se escondan las casas ajenas',
        reply: 'Ya no las ves, pero siguen abiertas. Quien se sepa el número de la casa entra igual.',
        effect: 'hidden',
      },
      { text: 'Que solo pase quien tenga cuenta', reply: 'Tú tienes cuenta. Y mira dónde acabas de meter la nariz.' },
      { text: 'Que cada puerta revise de quién es, cada vez', reply: '', ok: true },
    ],
    win: 'Eso. La cuenta dice quién eres. La puerta decide si puedes pasar. Son dos preguntas distintas.',
    note: [
      'Iniciar sesión dice quién eres. El permiso dice qué puedes hacer.',
      'Esconder un botón no protege nada: la revisión va en el servidor, en cada petición.',
    ],
  },
  {
    id: 'p-dos',
    kind: 'sql',
    own: false,
    topic: 'Pedir la cosa y revisar de quién es',
    lesson: {
      demo: {
        say: 'Así pregunta una puerta que sí revisa. Tú pides la casa 1.',
        parts: [
          { code: 'SELECT owner, inside', means: 'Muestra de quién es y qué hay adentro' },
          { code: 'FROM houses', means: 'de las casas' },
          { code: 'WHERE id = 1', means: 'solo la casa 1' },
          { code: "AND owner = 'tu'", means: 'y además tiene que ser tuya. Deben cumplirse las dos' },
        ],
        saw: 'Una puerta: la tuya. Si pidieras la 3, no se encendería ninguna.',
      },
      fill: {
        say: 'Nova pide su casa, la 3. ¿Quién va en el hueco? Es texto, así que lleva comillas simples.',
        before: 'SELECT owner, inside FROM houses WHERE id = 3 AND owner = ',
        answer: "'nova'",
        after: '',
        strict: false,
        win: 'A Nova sí le abre. La misma puerta que contigo se queda cerrada.',
      },
    },
    say: 'Ahora tú. Tía Pixel pide su casa, la 4. Escribe la pregunta que hace la puerta.',
    task: "Muestra owner e inside donde id sea 4 y owner sea 'pixel'.",
    win: 'Número correcto y persona correcta. Con una sola de las dos no alcanza. Ya se lo puse a todas las puertas.',
    hints: ["Es como el ejemplo, con id = 4 y owner = 'pixel'.", 'Entre las dos condiciones va AND.'],
    reference: "SELECT owner, inside FROM houses WHERE id = 4 AND owner = 'pixel'",
    note: [
      'Al buscar algo por su número, revisa también que sea de quien lo pide.',
      'Si solo revisas el número, cualquiera lo cambia y ve lo de otra persona.',
      'Con AND deben cumplirse las dos condiciones.',
    ],
  },
  {
    id: 'p-probar',
    kind: 'door',
    topic: 'Probar que sí y que no',
    say: '',
    away: 'Desde aquí no se nota. Ve a las puertas y pruébalas.',
    go: 'Ir a probarlas',
    verb: 'Probar esta puerta',
    tries: [
      {
        objective: 'Intenta entrar a la casa de Nova',
        hint: 'Ahora no debería abrirse. Acércate y pulsa E.',
        target: NOVA,
        ids: [2, NOVA, 4, 5],
        wrong: 'Esa es la tuya. Primero prueba una ajena.',
        line: 'No abre. «Esta casa no es tuya». Falta ver que la tuya sí abra.',
      },
      {
        objective: 'Ahora entra a tu casa',
        hint: 'Esta sí debe abrirse. Es la primera de la izquierda.',
        target: MINE,
        ids: [MINE],
        wrong: 'Tampoco abre. Bien. Ahora prueba la tuya.',
        line: '',
      },
    ],
    win: 'Se abrió. La ajena no y la tuya sí: probaste las dos cosas.',
    note: [
      'Un permiso se prueba dos veces: con quien sí puede y con quien no.',
      'Si solo pruebas lo tuyo, no te enteras de que lo ajeno también abre.',
    ],
  },
  {
    id: 'p-minimo',
    kind: 'choice',
    topic: 'Solo el permiso necesario',
    say: 'Las puertas ya revisan. Pero encontré la ficha de tu cuenta. Léela y dime qué hacemos.',
    message: 'Tu cuenta · Puede: ver, cambiar y BORRAR toda la ciudad · Permiso agregado: anoche, 02:11',
    options: [
      {
        text: 'Dejarlo así, por si un día hace falta',
        reply: 'Hizo falta anoche, a quien entró con tu nombre. Mira cuántas puertas podía borrar.',
        effect: 'loose',
      },
      {
        text: 'Quitarle todos los permisos',
        reply: 'Listo: ahora tampoco entras a tu casa. Seguro es, pero vas a dormir en la calle.',
        effect: 'locked',
      },
      { text: 'Que solo pueda ver y cambiar lo suyo', reply: '', ok: true },
    ],
    win: 'Lo justo. Si alguien vuelve a usar tu cuenta, el daño se queda en una sola casa.',
    note: [
      'Cada cuenta debe tener solo los permisos que usa. En inglés: least privilege.',
      'Así, si alguien roba una cuenta, el daño es pequeño.',
    ],
  },
];
const RULE = SHARED.findIndex((s) => s.id === 'p-dos');
export const neighborSteps = (slot: 'owner' | 'guest'): Step[] => [...SHARED, OWN[slot]];

export const INTRO: Line[] = [
  { who: 'bit', text: 'Con tu cuenta borraron la ciudad entera. Eso no debería poder hacerse desde una sala.' },
  { who: 'tu', text: 'Yo solo la uso para entrar a mi casa.' },
  { who: 'bit', text: 'Eso crees. Voy a proyectar las cinco casas de la calle. Intenta abrir las que no son tuyas.' },
  { who: 'bit', text: 'Es por ciencia. Y si ves unos calcetines, no son míos.' },
];
export const OUTRO: Line[] = [
  { who: 'bit', text: 'Ya sabemos por qué pudo borrar todo: a las 02:11 alguien le dio ese permiso a tu cuenta.' },
  { who: 'tu', text: '¿Y quién puede repartir permisos?' },
  {
    who: 'bit',
    text: 'Nadie. Ese cambio entró por un formulario que solo pregunta tu nombre. Alguien escribió ahí otra cosa.',
  },
];
export const NEIGHBOR_MISSION = 'permisos-1';
export const neighborNote = noteOf('puerta');
export const { load: loadNeighbor, save: saveNeighbor } = progressStore(
  'neighbor',
  HOUSES.map((h) => h.id),
  SHARED.length,
);
const OTHERS = HOUSES.filter((h) => h.id !== MINE).map((h) => h.id);

export const NEIGHBOR_STOP: DoorStop = {
  id: 'permisos',
  mission: NEIGHBOR_MISSION,
  table: 'houses',
  rows: HOUSES,
  name: (id) => TITLES[id],
  title: 'owner',
  legend: 'Etiquetas de las casas (houses)',
  secret: true,
  columns: [
    { code: 'id', means: 'el número de la casa' },
    { code: 'owner', means: 'de quién es: tu, sol, nova, pixel o bit' },
    { code: 'inside', means: 'qué hay adentro' },
    { code: 'can_delete', means: 'quién puede borrar: todos o casa (solo quien vive ahí)' },
    { code: 'changed_at', means: 'a qué hora cambió ese permiso' },
  ],
  steps: neighborSteps,
  note: neighborNote,
  load: loadNeighbor,
  save: saveNeighbor,
  intro: INTRO,
  outro: OUTRO,
  setup: () => housesSql(HOUSES),
  make: (seed) => housesSql(makeHouses(seed)),
  look: {
    need: 3,
    objective: 'Intenta abrir 3 casas',
    hint: 'Usa tu propia cuenta: acércate a una puerta y pulsa E.',
    early: 'Primero intenta abrir 3 casas del piso.',
    first: 'Cuéntale a Bit en tu computadora',
    verb: 'Intentar abrir',
    line: (id, shut) => (shut ? 'No abre. «Esta casa no es tuya».' : PEEK[id]),
  },
  copied:
    'En esta calle sale, pero en otra dejaría pasar a quien no debe. Escribe las dos condiciones, unidas con AND.',
  scene: ({ step, index, looked, solved, writing, effect }) => {
    const fixed = index > RULE || (index === RULE && solved && writing);
    if (effect === 'locked') return { closed: HOUSES.map((h) => h.id), red: [] };
    if (effect === 'loose') return { closed: [], red: HOUSES.filter((h) => h.can_delete === 'todos').map((h) => h.id) };
    if (effect === 'hidden') return { closed: [], red: OTHERS };
    // En rojo: las ajenas que se abrieron sin preguntar.
    return {
      closed: fixed ? OTHERS : [],
      red: fixed || step.kind === 'door' ? [] : looked.filter((id) => id !== MINE),
    };
  },
};
