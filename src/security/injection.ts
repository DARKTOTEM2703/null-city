// «La pregunta con trampa»: tercera parada. Datos y reglas puras.
// La idea central: lo que escribe una persona es un dato, nunca parte de la pregunta.
import { mulberry32 } from '../datavault/datasets';
import type { Line } from '../story/chapter1';
import { noteOf, progressStore, quoted, type DoorStop, type SqlStep, type Step } from './stop';

export type Locker = { id: number; owner: string; inside: string; typed: string; opened_at: string };
export const TRAP = "x' OR 'a'='a";
export const LOCKERS: Locker[] = [
  { id: 1, owner: 'tu', inside: 'llave de repuesto', typed: 'tu', opened_at: '08:30' },
  { id: 2, owner: 'sol', inside: 'postal del mar', typed: 'sol', opened_at: '09:10' },
  { id: 3, owner: 'nova', inside: 'casete sin nombre', typed: TRAP, opened_at: '02:11' },
  { id: 4, owner: 'pixel', inside: 'taza nueva', typed: TRAP, opened_at: '02:11' },
  { id: 5, owner: 'bit', inside: 'calcetín trece', typed: TRAP, opened_at: '02:11' },
];
const TITLES: Record<number, string> = {
  1: 'Tu casillero',
  2: 'Casillero de Sol',
  3: 'Casillero de Nova',
  4: 'Casillero de Tía Pixel',
  5: 'Casillero de Bit',
};
export const lockersSql = (
  rows: Locker[],
) => `CREATE TABLE lockers (id INTEGER PRIMARY KEY, owner TEXT NOT NULL UNIQUE, inside TEXT NOT NULL, typed TEXT NOT NULL, opened_at TEXT NOT NULL);
INSERT INTO lockers VALUES ${rows.map((l) => `(${l.id},${quoted(l.owner)},${quoted(l.inside)},${quoted(l.typed)},${quoted(l.opened_at)})`).join(',')};`;

/** Otros correos ficticios. Aquí la hora y la trampa no siempre van juntas: hay que preguntar justo lo que se pide. */
export function makeLockers(seed: number): Locker[] {
  const rnd = mulberry32(seed);
  const owners = ['tu', 'luz', 'rio', 'nova', 'pixel', 'mar', 'sol'].sort(() => rnd() - 0.5);
  const kinds = [
    [true, '02:11'],
    [true, '07:45'],
    [false, '02:11'],
    [false, '10:20'],
    [rnd() < 0.5, '02:11'],
    [rnd() < 0.5, '18:00'],
  ].sort(() => rnd() - 0.5) as [boolean, string][];
  return owners.map((owner, i) => {
    const [trap, opened_at] = owner === 'tu' ? ([false, '12:00'] as const) : kinds.pop()!;
    return { id: i + 1, owner, inside: `cosa ${i + 1}`, typed: trap ? TRAP : owner, opened_at };
  });
}

const own = {
  kind: 'sql',
  own: true,
  id: 'i-huella',
  topic: 'Encontrar lo que no cuadra',
  say: 'Este va por tu cuenta. ¿En qué casilleros lo que escribieron no es el nombre de su dueño?',
  win: 'Tres, con la misma trampa. Así entró el cambio de permisos: por una casilla que solo pedía un nombre.',
  note: ['Distinto se escribe <>.', 'Guardar lo que la gente escribe ayuda a encontrar intentos raros después.'],
} as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: {
    ...own,
    note: [...own.note],
    task: 'Muestra owner y typed donde typed sea distinto de owner, en orden alfabético por owner.',
    hints: ['Distinto se escribe <>. Compara dos etiquetas: typed <> owner', 'Al final: ORDER BY owner'],
    reference: 'SELECT owner, typed FROM lockers WHERE typed <> owner ORDER BY owner',
  },
  guest: {
    ...own,
    note: [...own.note],
    task: 'Muestra owner y opened_at donde typed sea distinto de owner, en orden alfabético por owner.',
    hints: ['Distinto se escribe <>. Compara dos etiquetas: typed <> owner', 'Al final: ORDER BY owner'],
    reference: 'SELECT owner, opened_at FROM lockers WHERE typed <> owner ORDER BY owner',
  },
};
const SHARED: Step[] = [
  {
    id: 'i-o',
    kind: 'sql',
    own: false,
    topic: 'Una cosa o la otra',
    lesson: {
      demo: {
        say: 'Antes de la trampa, una palabra nueva: OR. Mira.',
        parts: [
          { code: 'SELECT owner, inside', means: 'Muestra de quién es y qué hay adentro' },
          { code: 'FROM lockers', means: 'de los casilleros' },
          { code: "WHERE owner = 'tu'", means: 'donde el dueño seas tú' },
          { code: "OR owner = 'bit'", means: 'o donde sea Bit. Basta que se cumpla una' },
        ],
        saw: 'Dos casilleros. Con AND deben cumplirse las dos cosas; con OR basta una.',
      },
      fill: {
        say: 'Ahora el de Sol o el de Nova. Escribe el nombre que falta, con sus comillas.',
        before: "SELECT owner, inside FROM lockers WHERE owner = 'sol' OR owner = ",
        answer: "'nova'",
        after: '',
        strict: false,
        win: 'Eso. OR abre más puertas. Guarda esa idea, que ahí está el truco.',
      },
    },
    say: 'Ahora tú. Quiero ver el tuyo y también los que se abrieron a las 02:11.',
    task: "Muestra owner y opened_at donde owner sea 'tu' o opened_at sea '02:11'.",
    win: 'El tuyo se abrió en la mañana, normal. Los otros tres, de madrugada y en el mismo minuto.',
    hints: ["Es como el ejemplo, pero la segunda parte es opened_at = '02:11'.", 'Entre las dos partes va OR.'],
    reference: "SELECT owner, opened_at FROM lockers WHERE owner = 'tu' OR opened_at = '02:11'",
    note: ['Con OR basta que se cumpla una de las dos condiciones.', 'Con AND deben cumplirse las dos.'],
  },
  {
    id: 'i-trampa',
    kind: 'sql',
    own: false,
    topic: 'Cómo funciona una inyección SQL',
    form: { before: "SELECT owner, inside FROM lockers WHERE owner = '", after: "'" },
    say: 'Así pregunta el correo: pega lo que escribes entre dos comillas. Hazle la trampa tú, aquí no se rompe nada.',
    task: 'Abre los cinco sin saber ningún nombre. Tu texto entra en el hueco.',
    win: 'Se abrieron los cinco. Tu comilla cerró el nombre y lo demás ya no fue un nombre: fue parte de la pregunta.',
    hints: [
      "Una comilla cierra el nombre antes de tiempo. Empieza con x'",
      "Después, un OR que siempre sea verdad: 'a' es igual a 'a'.",
      `Escribe: ${TRAP}`,
    ],
    reference: 'SELECT owner, inside FROM lockers',
    note: [
      'Si un programa pega tu texto dentro de la pregunta, tu texto puede cambiar la pregunta. Eso es una inyección SQL.',
      'Aquí se practica con datos inventados. Probarlo en un sistema ajeno, sin permiso, es delito en muchos países.',
    ],
  },
  {
    id: 'i-regla',
    kind: 'choice',
    topic: 'La pregunta y el dato van aparte',
    say: 'Ya viste el hueco. ¿Cómo lo arreglamos?',
    message: `Lo que recibe el correo · nombre: ${TRAP}`,
    options: [
      {
        text: 'Prohibir las comillas',
        reply: 'La señora O’Farrill ya no puede recoger su correo. Y hay trampas que ni usan comillas.',
      },
      {
        text: 'Que ya no salgan mensajes de error',
        reply: 'Quien hace la trampa no necesita leerlos. Mira el piso: los cinco siguen abiertos.',
        effect: 'open',
      },
      { text: 'Mandar el nombre aparte, como dato', reply: '', ok: true },
    ],
    win: 'Eso. La pregunta ya está escrita y el nombre llega después. Diga lo que diga, solo es un nombre.',
    note: [
      'Se llama consulta parametrizada: WHERE owner = ? y el nombre viaja aparte.',
      'En Java es PreparedStatement. Nunca se arma la pregunta sumando textos.',
    ],
  },
  {
    id: 'i-probar',
    kind: 'door',
    topic: 'Repetir la trampa después de arreglar',
    say: '',
    away: 'Desde aquí no se nota. Ve a los casilleros y repite la trampa.',
    go: 'Ir a probarla',
    verb: 'Escribir aquí',
    tries: [
      {
        objective: 'Repite la trampa en el casillero de Nova',
        hint: 'Acércate y pulsa E. Yo escribo la trampa por ti.',
        target: 3,
        ids: [2, 3, 4, 5],
        wrong: 'Ese es el tuyo. Primero prueba la trampa en uno ajeno.',
        line: 'No abrió: «No hay nadie que se llame x’ OR ’a’=’a». Ahora abre el tuyo con tu nombre.',
      },
      {
        objective: 'Abre tu casillero con tu nombre',
        hint: 'Es el primero de la izquierda.',
        target: 1,
        ids: [1],
        wrong: 'Tampoco abrió. Bien. Ahora prueba el tuyo.',
        line: '',
      },
    ],
    win: 'Abrió con tu nombre. La trampa ya no sirve y el correo sigue funcionando.',
    note: [
      'Después de arreglar algo, repite el ataque para comprobar que ya no pasa.',
      'Revisa también que lo normal siga funcionando.',
    ],
  },
];
const TRICK = SHARED.findIndex((s) => s.id === 'i-trampa'),
  RULE = SHARED.findIndex((s) => s.id === 'i-regla');
const ALL = LOCKERS.map((l) => l.id);
const progress = progressStore('injection', ALL, SHARED.length);

export const INJECTION_STOP: DoorStop = {
  id: 'inyeccion',
  mission: 'inyeccion-1',
  table: 'lockers',
  rows: LOCKERS,
  name: (id) => TITLES[id],
  title: 'owner',
  legend: 'Etiquetas de los casilleros (lockers)',
  columns: [
    { code: 'owner', means: 'de quién es: tu, sol, nova, pixel o bit' },
    { code: 'inside', means: 'qué hay adentro' },
    { code: 'typed', means: 'qué escribieron la última vez para abrirlo' },
    { code: 'opened_at', means: 'a qué hora se abrió por última vez' },
  ],
  steps: (slot) => [...SHARED, OWN[slot]],
  note: noteOf('trampa'),
  ...progress,
  intro: [
    {
      who: 'bit',
      text: 'El cambio de permisos entró por el correo. Ahí solo te piden tu nombre para abrir tu casillero.',
    },
    { who: 'tu', text: '¿Y qué se puede romper escribiendo un nombre?' },
    {
      who: 'bit',
      text: 'Eso mismo pensó quien lo programó. Te proyecto los casilleros: fíjate en lo que escribieron.',
    },
  ],
  outro: [
    { who: 'bit', text: 'Ya cerramos el truco. Pero la orden de las 02:11 llegó firmada, y la firma era válida.' },
    { who: 'tu', text: '¿Alguien robó una clave?' },
    { who: 'bit', text: 'No hizo falta. Es la clave de fábrica. Lleva ahí desde que instalaron la ciudad.' },
  ] satisfies Line[],
  setup: () => lockersSql(LOCKERS),
  make: (seed) => lockersSql(makeLockers(seed)),
  look: {
    need: 3,
    objective: 'Lee 3 casilleros',
    hint: 'Acércate a uno, pulsa E y mira qué escribieron para abrirlo.',
    early: 'Primero lee 3 casilleros del piso.',
    first: 'Cuéntale a Bit en tu computadora',
    verb: 'Leer este casillero',
    line: (id) =>
      LOCKERS[id - 1].typed === TRAP
        ? 'Eso no es un nombre. Y aun así abrió.'
        : 'Escribieron su nombre y abrió. Normal.',
  },
  copied: 'Con estos casilleros sale, pero en otro correo fallaría. Escribe las condiciones tal como se piden.',
  scene: ({ index, solved, effect }) => {
    if (effect === 'open') return { closed: [], red: ALL };
    if (index > RULE || (index === RULE && solved)) return { closed: ALL.filter((id) => id !== 1), red: [] };
    return { closed: [], red: index === RULE || (index === TRICK && solved) ? ALL : [] };
  },
};
