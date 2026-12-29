// «La llave bajo el tapete»: cuarta parada. Datos y reglas puras.
// La idea central: lo que viene de fábrica lo conoce todo el mundo. Se cambia, se guarda aparte y se apaga lo que sobra.
import { mulberry32 } from '../datavault/datasets';
import { noteOf, progressStore, quoted, type DoorStop, type SqlStep, type Step } from './stop';

export type Machine = { id: number; name: string; key_type: string; open_to: string; in_use: string };
const PANEL = 4;
export const MACHINES: Machine[] = [
  { id: 1, name: 'Timbre de tu casa', key_type: 'propia', open_to: 'calle', in_use: 'si' },
  { id: 2, name: 'Letrero del café', key_type: 'fabrica', open_to: 'cafe', in_use: 'si' },
  { id: 3, name: 'Relé de la calle', key_type: 'propia', open_to: 'calle', in_use: 'si' },
  { id: PANEL, name: 'Panel de pruebas', key_type: 'fabrica', open_to: 'calle', in_use: 'no' },
  { id: 5, name: 'Radio de Nova', key_type: 'vacia', open_to: 'adentro', in_use: 'si' },
];
export const machinesSql = (
  rows: Machine[],
) => `CREATE TABLE machines (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, key_type TEXT NOT NULL, open_to TEXT NOT NULL, in_use TEXT NOT NULL);
INSERT INTO machines VALUES ${rows.map((m) => `(${m.id},${quoted(m.name)},${quoted(m.key_type)},${quoted(m.open_to)},${quoted(m.in_use)})`).join(',')};`;

/** Otras ciudades ficticias. Siempre hay máquinas que cumplen solo una de las condiciones. */
export function makeMachines(seed: number): Machine[] {
  const rnd = mulberry32(seed);
  const names = ['Bomba', 'Cámara', 'Farola', 'Grúa', 'Kiosco', 'Puente', 'Semáforo', 'Tranvía'].sort(
    () => rnd() - 0.5,
  );
  const kinds = [
    ['fabrica', 'calle', 'si'],
    ['vacia', 'cafe', 'no'],
    ['fabrica', 'adentro', 'si'],
    ['vacia', 'adentro', 'no'],
    ['propia', 'calle', 'si'],
    ['propia', 'cafe', 'no'],
    ['vacia', 'calle', 'si'],
    ['fabrica', 'cafe', rnd() < 0.5 ? 'si' : 'no'],
  ].sort(() => rnd() - 0.5);
  return kinds.map(([key_type, open_to, in_use], i) => ({ id: i + 1, name: names[i], key_type, open_to, in_use }));
}

const own = {
  kind: 'sql',
  own: true,
  id: 'c-faltan',
  topic: 'Revisar lo que falta',
  say: 'Este va por tu cuenta. ¿Qué máquinas sí se usan y todavía no tienen clave propia?',
  win: 'El letrero y la radio. Ya les puse clave propia. Nova dice que su radio «así estaba bien». No estaba bien.',
  note: [
    'Una revisión útil dice qué falta, no solo qué está bien.',
    'Repite la misma lista cada cierto tiempo: las cosas cambian.',
  ],
} as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: {
    ...own,
    note: [...own.note],
    task: "Muestra name y key_type donde in_use sea 'si' y key_type sea distinto de 'propia', en orden alfabético por name.",
    hints: [
      "Distinto se escribe <>: key_type <> 'propia'",
      "Une las dos: in_use = 'si' AND key_type <> 'propia'",
      'Al final: ORDER BY name',
    ],
    reference: "SELECT name, key_type FROM machines WHERE in_use = 'si' AND key_type <> 'propia' ORDER BY name",
  },
  guest: {
    ...own,
    note: [...own.note],
    task: "Muestra name y open_to donde in_use sea 'si' y key_type sea distinto de 'propia', en orden alfabético por name.",
    hints: [
      "Distinto se escribe <>: key_type <> 'propia'",
      "Une las dos: in_use = 'si' AND key_type <> 'propia'",
      'Al final: ORDER BY name',
    ],
    reference: "SELECT name, open_to FROM machines WHERE in_use = 'si' AND key_type <> 'propia' ORDER BY name",
  },
};
const SHARED: Step[] = [
  {
    id: 'c-fabrica',
    kind: 'sql',
    own: false,
    topic: 'Claves de fábrica',
    lesson: {
      demo: {
        say: 'Palabra nueva: IN. Sirve para dar una lista en vez de repetir OR.',
        parts: [
          { code: 'SELECT name, open_to', means: 'Muestra la máquina y desde dónde se alcanza' },
          { code: 'FROM machines', means: 'de todas las máquinas' },
          { code: "WHERE open_to IN ('calle', 'cafe')", means: 'donde el lugar sea uno de esta lista' },
        ],
        saw: 'Cuatro se alcanzan desde afuera. Todavía no sabemos si tienen buena clave.',
      },
      fill: {
        say: "Ahora las que no tienen clave propia: 'fabrica' o 'vacia'. ¿Qué falta en la lista?",
        before: "SELECT name, key_type FROM machines WHERE key_type IN ('fabrica', ",
        answer: "'vacia'",
        after: ')',
        strict: false,
        win: 'Tres. La radio de Nova ni siquiera tiene clave. Luego hablo con esa persona.',
      },
    },
    say: 'Ahora tú: junta las dos listas. ¿Cuáles podía abrir cualquiera desde afuera?',
    task: "Muestra name y key_type donde key_type sea 'fabrica' o 'vacia', y open_to sea 'calle' o 'cafe'.",
    win: 'El letrero y el panel de pruebas. Por ese panel firmaron la orden de las 02:11, con la clave 1234.',
    hints: [
      'Son las dos listas del ejemplo, unidas con AND.',
      "WHERE key_type IN ('fabrica', 'vacia') AND open_to IN ('calle', 'cafe')",
    ],
    reference:
      "SELECT name, key_type FROM machines WHERE key_type IN ('fabrica', 'vacia') AND open_to IN ('calle', 'cafe')",
    note: [
      'IN compara con una lista: es más corto que repetir OR.',
      'Las claves de fábrica vienen en el manual: cualquiera las conoce. Cámbialas antes de usar el aparato.',
    ],
  },
  {
    id: 'c-secreto',
    kind: 'choice',
    topic: 'Dónde guardar una clave',
    say: 'El letrero ya tiene clave nueva. Pero el letrero la necesita para encender. ¿Dónde la dejamos?',
    options: [
      {
        text: 'En un papel pegado atrás del letrero',
        reply: 'Eso es la llave bajo el tapete. Es el primer lugar donde alguien busca.',
      },
      {
        text: 'Escrita dentro de su programa',
        reply: 'El programa se copia, se comparte y guarda su historia. La clave viajaría con cada copia.',
      },
      { text: 'Aparte, donde solo el letrero pueda leerla', reply: '', ok: true },
    ],
    win: 'Eso. El programa dice «necesito la clave», pero no la lleva escrita. Si se copia, la clave no se va con él.',
    note: [
      'Los secretos van en variables de entorno o en un gestor de secretos, nunca en el código ni en Git.',
      'Si una clave ya se subió a Git, no basta borrarla: hay que cambiarla.',
    ],
  },
  {
    id: 'c-apagar',
    kind: 'door',
    topic: 'Apagar lo que no se usa',
    say: '',
    away: 'Desde aquí no. Ve al panel de pruebas y apágalo.',
    go: 'Ir a apagarlo',
    verb: 'Apagar esta máquina',
    tries: [
      {
        objective: 'Apaga la máquina que nadie usa',
        hint: 'Lee in_use en cada una, o recuerda cuál era de pruebas.',
        target: PANEL,
        ids: [PANEL],
        wrong: 'Esa sí se usa. Busca la que diga in_use: no.',
        line: '',
      },
    ],
    win: 'Se apagó. Nadie lo usaba desde hace años y aun así seguía contestando.',
    note: [
      'Cada cosa encendida es una entrada más que cuidar.',
      'Lo que no se usa se apaga: pruebas viejas, cuentas viejas y páginas olvidadas.',
    ],
  },
  {
    id: 'c-lista',
    kind: 'choice',
    topic: 'Seguro desde el primer día',
    say: 'Mañana instalan una máquina nueva. ¿Qué hacemos?',
    options: [
      {
        text: 'Encenderla ya y cambiar la clave después',
        reply: '«Después» fue lo que dijeron del panel. Mira cuánto duró.',
      },
      {
        text: 'Esconderla para que nadie la vea',
        reply: 'Quien busca prueba todas las direcciones, una por una. La va a encontrar.',
      },
      { text: 'Seguir la misma lista antes de encenderla', reply: '', ok: true },
    ],
    win: 'Clave propia, solo lo necesario encendido y nada abierto a la calle sin motivo. Siempre igual.',
    note: [
      'Lista corta: cambiar claves, apagar lo que sobra, no enseñar errores internos y dar solo los permisos justos.',
      'Si la lista la aplica un programa, nadie se la salta por prisa.',
    ],
  },
];
const DOOR = SHARED.findIndex((s) => s.kind === 'door');
const progress = progressStore(
  'config',
  MACHINES.map((m) => m.id),
  SHARED.length,
);

export const CONFIG_STOP: DoorStop = {
  id: 'config',
  mission: 'config-1',
  table: 'machines',
  rows: MACHINES,
  name: (id) => MACHINES[id - 1].name,
  title: 'name',
  legend: 'Etiquetas de las máquinas (machines)',
  columns: [
    { code: 'name', means: 'cómo se llama la máquina' },
    { code: 'key_type', means: 'su clave: propia, fabrica o vacia (sin clave)' },
    { code: 'open_to', means: 'desde dónde se alcanza: calle, cafe o adentro' },
    { code: 'in_use', means: 'si alguien la usa: si o no' },
  ],
  steps: (slot) => [...SHARED, OWN[slot]],
  note: noteOf('llave'),
  ...progress,
  intro: [
    {
      who: 'bit',
      text: 'La orden venía firmada con la clave de fábrica. Todas las máquinas de la ciudad salieron con la misma: 1234.',
    },
    { who: 'tu', text: '¿Y nadie la cambió?' },
    { who: 'bit', text: 'Vamos a ver. Te proyecto cinco máquinas. Prueba 1234 en cada una. Con cariño.' },
  ],
  outro: [
    { who: 'bit', text: 'Detrás del panel había un cable de más. Alguien lo usaba para escuchar.' },
    { who: 'tu', text: '¿Escuchar qué?' },
    { who: 'bit', text: 'Todo lo que la ciudad se manda sin sobre. Y se manda mucho.' },
  ],
  setup: () => machinesSql(MACHINES),
  make: (seed) => machinesSql(makeMachines(seed)),
  look: {
    need: 3,
    objective: 'Prueba la clave 1234 en 3 máquinas',
    hint: 'Acércate a una y pulsa E.',
    early: 'Primero prueba 3 máquinas del piso.',
    first: 'Cuéntale a Bit en tu computadora',
    verb: 'Probar 1234',
    line: (id, shut) =>
      shut
        ? 'Está apagada. Ya no contesta.'
        : {
            propia: 'No abrió. Alguien sí le cambió la clave.',
            fabrica: '1234… y abrió. Así de fácil.',
            vacia: 'Abrió antes de que escribieras. No tiene clave.',
          }[MACHINES[id - 1].key_type]!,
  },
  copied: 'Con estas máquinas sale, pero en otra ciudad fallaría. Escribe todas las condiciones que se piden.',
  scene: ({ step, index, solved, writing }) => {
    const weak = [2, PANEL],
      off = index > DOOR ? [PANEL] : [];
    if (step.kind === 'sql' && step.own) return { closed: off, red: solved ? [] : [2, 5] };
    return { closed: off, red: index > 0 || (solved && writing) ? weak.filter((id) => !off.includes(id)) : [] };
  },
};
