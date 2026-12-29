// «Las huellas de las 02:17»: sexta y última parada. Datos y reglas puras.
// La idea central: un registro sirve si alguien lo lee, y una alarma sirve si avisa lo que importa.
import { mulberry32 } from '../datavault/datasets';
import { STREET_STAGE } from './stage';
import { noteOf, progressStore, quoted, type DoorStop, type SqlStep, type Step } from './stop';

export type Trace = { id: number; action: string; account: string; source: string; logged_at: string };
const ALARM = 2;
export const TRACES: Trace[] = [
  { id: 1, action: 'Borrar los nombres', account: 'tu', source: 'panel', logged_at: '02:17' },
  { id: ALARM, action: 'Callar la alarma', account: 'nova', source: 'torre', logged_at: '01:15' },
  { id: 3, action: 'Guardar una copia', account: 'eco', source: 'panel', logged_at: '02:18' },
  { id: 4, action: 'Cambiar permisos', account: 'correo', source: 'panel', logged_at: '02:11' },
  { id: 5, action: 'Usar tu sesión', account: 'tu', source: 'panel', logged_at: '02:16' },
];
export const tracesSql = (
  rows: Trace[],
) => `CREATE TABLE events (id INTEGER PRIMARY KEY, action TEXT NOT NULL UNIQUE, account TEXT NOT NULL, source TEXT NOT NULL, logged_at TEXT NOT NULL);
INSERT INTO events VALUES ${rows.map((t) => `(${t.id},${quoted(t.action)},${quoted(t.account)},${quoted(t.source)},${quoted(t.logged_at)})`).join(',')};`;

/** Otras noches ficticias. Lo primero y lo último nunca es del panel, y las horas no se repiten. */
export function makeTraces(seed: number): Trace[] {
  const rnd = mulberry32(seed);
  const hours = ['01:05', '01:40', '02:12', '02:20', '02:33', '03:10', '04:45'];
  const actions = ['Abrir', 'Cerrar', 'Copiar', 'Leer', 'Mover', 'Probar', 'Sumar'].sort(() => rnd() - 0.5);
  const middle = ['panel', 'torre', 'panel', rnd() < 0.5 ? 'panel' : 'cafe', 'panel'].sort(() => rnd() - 0.5);
  return hours
    .map((logged_at, i) => ({
      action: actions[i],
      account: ['tu', 'nova', 'eco'][Math.floor(rnd() * 3)],
      source: i === 0 || i === 6 ? 'torre' : middle[i - 1],
      logged_at,
    }))
    .sort(() => rnd() - 0.5)
    .map((t, i) => ({ id: i + 1, ...t }));
}

const own = {
  kind: 'sql',
  own: true,
  id: 'h-historia',
  topic: 'Reconstruir lo que pasó',
  say: 'Este va por tu cuenta. Cuéntame la noche completa: todo lo que hizo el panel, en orden.',
  win: 'Permisos, tu sesión, el borrado… y una copia. Quien quiere hacer daño no guarda una copia.',
  note: [
    'Poner los hechos en orden cuenta la historia: qué pasó primero y qué vino después.',
    'Una línea de tiempo separa lo que se sabe de lo que se supone.',
  ],
} as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: {
    ...own,
    note: [...own.note],
    task: "Muestra logged_at y action donde source sea 'panel', de lo primero a lo último.",
    hints: ["La condición es source = 'panel'.", 'De lo primero a lo último: ORDER BY logged_at, sin DESC.'],
    reference: "SELECT logged_at, action FROM events WHERE source = 'panel' ORDER BY logged_at",
  },
  guest: {
    ...own,
    note: [...own.note],
    task: "Muestra action y account donde source sea 'panel', de lo primero a lo último.",
    hints: ["La condición es source = 'panel'.", 'De lo primero a lo último: ORDER BY logged_at, sin DESC.'],
    reference: "SELECT action, account FROM events WHERE source = 'panel' ORDER BY logged_at",
  },
};
const SHARED: Step[] = [
  {
    id: 'h-primera',
    kind: 'sql',
    own: false,
    topic: 'Lo primero y lo último',
    lesson: {
      demo: {
        say: 'Para leer un registro, empieza por lo más reciente. Eso hace DESC.',
        parts: [
          { code: 'SELECT action, logged_at', means: 'Muestra qué pasó y a qué hora' },
          { code: 'FROM events', means: 'de todas las huellas' },
          { code: 'ORDER BY logged_at DESC', means: 'de lo más reciente a lo más viejo' },
        ],
        saw: 'La 1 es lo último que pasó: guardar una copia. Qué raro.',
      },
      fill: {
        say: 'Si solo quieres la más reciente, pon un límite. ¿Cuántas huellas pides?',
        before: 'SELECT action, logged_at FROM events ORDER BY logged_at DESC LIMIT ',
        answer: '1',
        after: '',
        strict: true,
        win: 'LIMIT corta la lista. En un registro con miles de líneas, eso salva la noche.',
      },
    },
    say: 'Ahora al revés. ¿Qué fue lo primero que hizo el panel?',
    task: "Muestra action y logged_at donde source sea 'panel'. Solo la más vieja.",
    win: 'Cambiar permisos, a las 02:11. Desde ahí hasta el borrado hubo seis minutos para darse cuenta.',
    hints: ['Sin DESC, ORDER BY empieza por lo más viejo.', "WHERE source = 'panel' ORDER BY logged_at LIMIT 1"],
    reference: "SELECT action, logged_at FROM events WHERE source = 'panel' ORDER BY logged_at LIMIT 1",
    note: [
      'DESC ordena de más a menos. Sin DESC, de menos a más.',
      'LIMIT dice cuántas filas quieres. Siempre junto con ORDER BY.',
    ],
  },
  {
    id: 'h-alarma',
    kind: 'choice',
    topic: 'Una alarma que sí sirva',
    say: 'La alarma avisó del cambio de permisos. Nova la calló una hora antes. Mira por qué, y dime cómo la dejamos.',
    message: '412 avisos sin leer · «Cambió el viento» · «Alguien abrió una ventana» · «Cambió el viento»',
    options: [
      {
        text: 'Que avise de todo, siempre',
        reply: 'Eso hacía. Entre 412 avisos, el único importante se perdió. Y Nova quería dormir.',
      },
      {
        text: 'Dejarla apagada y revisar una vez al mes',
        reply: 'Te enteras un mes tarde. Aquí bastaron seis minutos.',
      },
      { text: 'Que avise solo lo raro, a quien pueda actuar', reply: '', ok: true },
    ],
    win: 'Pocos avisos y que importen. «Una cuenta recibió permiso de borrar todo» sí vale despertar a alguien.',
    note: [
      'Si una alarma suena por todo, la gente deja de escucharla.',
      'Un buen aviso dice qué pasó, a qué hora, con qué cuenta y qué hacer.',
    ],
  },
  {
    id: 'h-encender',
    kind: 'door',
    topic: 'Probar la alarma',
    say: '',
    away: 'Desde aquí no suena. Ve a la pisada de la alarma.',
    go: 'Ir a encenderla',
    verb: 'Encender desde aquí',
    tries: [
      {
        objective: 'Vuelve a encender la alarma',
        hint: 'Busca la pisada «Callar la alarma».',
        target: ALARM,
        ids: [ALARM],
        wrong: 'Esa no es la alarma. Busca la que Nova calló a las 01:15.',
        line: '',
      },
    ],
    win: 'Sonó una vez, clarito: «Panel de pruebas: hay alguien aquí». Espera. ¿Alguien?',
    note: ['Una alarma que nunca se prueba no es una alarma: es un adorno.'],
  },
  {
    id: 'h-actuar',
    kind: 'choice',
    topic: 'Qué hacer cuando ya pasó',
    say: 'El panel sigue encendido por dentro. Hay alguien ahí. ¿Qué hacemos primero?',
    options: [
      {
        text: 'Borrar el panel y empezar de cero',
        reply: 'Con eso se van las huellas y también la copia. Nunca sabríamos qué pasó.',
      },
      {
        text: 'Apagar todo y no contarle a nadie',
        reply: 'Mañana alguien encuentra el mismo hueco. Y los demás merecen saber qué se leyó de ellos.',
      },
      { text: 'Guardar las huellas, cortarle el paso y avisar', reply: '', ok: true },
    ],
    win: 'En ese orden. Ya le avisé a Nova y a Tía Pixel. Quien esté ahí, puede hablar, pero ya no tocar.',
    note: [
      'Primero conserva las pruebas y corta el acceso. Luego repara y explica.',
      'Se avisa a las personas afectadas. Después se escribe qué falló, sin buscar culpables.',
    ],
  },
];
/** De la primera a la última, por hora. */
export const TRAIL = [...TRACES].sort((a, b) => a.logged_at.localeCompare(b.logged_at)).map((t) => t.id);
const hour = (id: number) => TRACES.find((t) => t.id === id)!.logged_at;
const SAID = [
  '01:15. Nova calla la alarma. Desde aquí nadie escucha.',
  '02:11. El correo reparte permisos sin que nadie se entere.',
  '02:16. Usan tu sesión desde esta calle.',
  '02:17. Se borran los nombres. Pero las pisadas siguen.',
];
const FOLLOW: Step = {
  id: 'h-seguir',
  kind: 'door',
  topic: 'Seguir el rastro',
  say: '',
  away: 'El registro ya habló. Ahora camina las pisadas, de la más temprana a la última.',
  go: 'Seguir las pisadas',
  verb: 'Seguir esta pisada',
  tries: TRAIL.map((id, i) => ({
    objective: `Camina las pisadas en orden (${i} de ${TRAIL.length})`,
    hint: i
      ? '¿Qué pasó después? Las horas están en tu bitácora.'
      : 'Empieza por lo primero que pasó esa noche. Cuenta también la torre.',
    target: id,
    ids: [id],
    quiet: true,
    wrong: (other) =>
      hour(other) < hour(id)
        ? `Esa fue a las ${hour(other)} y ya la pasaste. Sigue hacia adelante.`
        : `Esa fue a las ${hour(other)}. Falta una más temprana.`,
    line: SAID[i] ?? '',
  })),
  win: '02:18. Alguien guardó una copia. Y las pisadas terminan aquí mismo.',
  note: [
    'Seguir los hechos en orden lleva a quien los hizo.',
    'La noche completa: ' +
      TRAIL.map((id) => `${hour(id)} ${TRACES.find((t) => t.id === id)!.action.toLowerCase()}`).join(', ') +
      '.',
  ],
};
const progress = progressStore(
  'traces',
  TRACES.map((t) => t.id),
  SHARED.length + 1,
);

export const TRACES_STOP: DoorStop = {
  id: 'huellas',
  mission: 'huellas-1',
  stage: STREET_STAGE,
  table: 'events',
  rows: TRACES,
  name: (id) => TRACES[id - 1].action,
  title: 'action',
  legend: 'Etiquetas de las huellas (events)',
  columns: [
    { code: 'action', means: 'qué se hizo' },
    { code: 'account', means: 'con qué cuenta: tu, nova, correo o eco' },
    { code: 'source', means: 'desde dónde: panel o torre' },
    { code: 'logged_at', means: 'a qué hora quedó anotado' },
  ],
  steps: (slot) => [...SHARED, OWN[slot], FOLLOW],
  note: noteOf('huella'),
  ...progress,
  intro: [
    { who: 'nova', text: 'Aquí Nova. Abrí el registro de la torre. Y sí, ya cambié mi clave. No digan nada.' },
    { who: 'bit', text: 'No dije nada. Lo pensé fuerte.' },
    {
      who: 'nova',
      text: 'Encendí las cinco pisadas de esa noche, aquí en la calle. Están revueltas. Una es mía, y me da pena.',
    },
  ],
  outro: [
    { who: 'narrador', text: '02:18. Alguien guardó una copia, y las pisadas terminan aquí mismo.' },
    { who: 'bit', text: 'Hay una cuenta que no conozco: eco. No es de nadie que viva aquí.' },
  ],
  setup: () => tracesSql(TRACES),
  make: (seed) => tracesSql(makeTraces(seed)),
  look: {
    need: 3,
    objective: 'Lee 3 pisadas',
    hint: 'Párate sobre una pisada y pulsa E.',
    early: 'Primero lee 3 pisadas de la calle.',
    first: 'Ponlas en orden en la terminal',
    verb: 'Leer esta pisada',
    line: (id) =>
      ({
        1: 'Tu cuenta, pero no desde tu casa. La orden salió del panel.',
        2: 'Esta es de Nova. Dice: «No me dejaba dormir».',
        3: 'Una copia de todos los nombres. ¿Quién borra algo y lo guarda?',
        4: 'Aquí empezó: el correo repartiendo permisos.',
        5: 'La terminal de la calle solo obedecía al panel.',
      })[id]!,
  },
  copied: 'Con estas huellas sale, pero otra noche fallaría. Escribe la condición y el orden que se piden.',
  // Al seguir el rastro, las que ya se caminaron se apagan.
  scene: ({ step, index, solved, writing, tryAt = 0 }) =>
    step.id === 'h-seguir'
      ? { closed: TRAIL.slice(0, tryAt), red: [] }
      : {
          closed: [],
          red:
            (step.kind === 'sql' && step.own && solved) || (!index && !(solved && writing))
              ? []
              : TRACES.filter((t) => t.source === 'panel').map((t) => t.id),
        },
};
