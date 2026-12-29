// «El mensaje a la vista»: quinta parada. Datos y reglas puras.
// La idea central: lo que viaja se cifra; las contraseñas ni siquiera se guardan, se guarda su huella.
import { mulberry32 } from '../datavault/datasets';
import { ROOF_STAGE } from './stage';
import { noteOf, progressStore, quoted, type DoorStop, type SqlStep, type Step } from './stop';

export type Message = { id: number; sender: string; address: string; body: string; sent_at: string };
export const MESSAGES: Message[] = [
  { id: 1, sender: 'tu', address: 'https://cafe.city', body: 'un té, por favor', sent_at: '01:20' },
  { id: 2, sender: 'sol', address: 'http://correo.city', body: 'llego tarde, mamá', sent_at: '01:50' },
  { id: 3, sender: 'nova', address: 'http://torre.city', body: 'clave de la torre: luna7', sent_at: '02:09' },
  { id: 4, sender: 'pixel', address: 'https://banco.city', body: 'depósito del café', sent_at: '01:05' },
  { id: 5, sender: 'bit', address: 'http://taller.city', body: 'busco calcetín, pago bien', sent_at: '02:30' },
];
const TITLES: Record<number, string> = {
  1: 'Mensaje tuyo',
  2: 'Mensaje de Sol',
  3: 'Mensaje de Nova',
  4: 'Mensaje de Tía Pixel',
  5: 'Mensaje de Bit',
};
const OPEN = MESSAGES.filter((m) => m.address.startsWith('http://')).map((m) => m.id),
  ALL = MESSAGES.map((m) => m.id);
export const messagesSql = (
  rows: Message[],
) => `CREATE TABLE messages (id INTEGER PRIMARY KEY, sender TEXT NOT NULL UNIQUE, address TEXT NOT NULL, body TEXT NOT NULL, sent_at TEXT NOT NULL);
INSERT INTO messages VALUES ${rows.map((m) => `(${m.id},${quoted(m.sender)},${quoted(m.address)},${quoted(m.body)},${quoted(m.sent_at)})`).join(',')};`;

/** Otras redes ficticias: cambian las direcciones, las horas y quién escribe. Las horas no se repiten. */
export function makeMessages(seed: number): Message[] {
  const rnd = mulberry32(seed);
  const senders = ['ana', 'beto', 'caro', 'dani', 'eli', 'fer', 'gabi'].sort(() => rnd() - 0.5);
  const hours = ['01:02', '01:30', '02:05', '02:11', '02:40', '03:15', '04:00'].sort(() => rnd() - 0.5);
  // Siempre hay abiertos y cerrados antes y después de las 02:11.
  return hours.map((sent_at, i) => ({
    id: i + 1,
    sender: senders[i],
    sent_at,
    body: `nota ${i + 1}`,
    address: `${['01:02', '02:05', '02:11', '03:15'].includes(sent_at) || (sent_at === '04:00' && rnd() < 0.5) ? 'http' : 'https'}://sitio${i + 1}.city`,
  }));
}

const own = {
  kind: 'sql',
  own: true,
  id: 'm-antes',
  topic: 'Lo que se pudo leer',
  say: 'Este va por tu cuenta. ¿Qué mensajes abiertos se pudieron leer antes de las 02:11?',
  win: 'El de Nova, a las 02:09, llevaba la clave de la torre. Dos minutos después empezó todo.',
  note: [
    'Tras un robo de datos hay que saber qué se pudo leer y desde cuándo.',
    'Una clave que viajó sin cifrar se cambia, aunque nadie parezca haberla usado.',
  ],
} as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: {
    ...own,
    note: [...own.note],
    task: "Muestra sender y sent_at donde address empiece con 'http://' y sent_at sea menor que '02:11', del más temprano al más tarde.",
    hints: ["Une dos condiciones: address LIKE 'http://%' AND sent_at < '02:11'", 'Al final: ORDER BY sent_at'],
    reference:
      "SELECT sender, sent_at FROM messages WHERE address LIKE 'http://%' AND sent_at < '02:11' ORDER BY sent_at",
  },
  guest: {
    ...own,
    note: [...own.note],
    task: "Muestra sender y body donde address empiece con 'http://' y sent_at sea menor que '02:11', del más temprano al más tarde.",
    hints: ["Une dos condiciones: address LIKE 'http://%' AND sent_at < '02:11'", 'Al final: ORDER BY sent_at'],
    reference: "SELECT sender, body FROM messages WHERE address LIKE 'http://%' AND sent_at < '02:11' ORDER BY sent_at",
  },
};
const SHARED: Step[] = [
  {
    id: 'm-abiertos',
    kind: 'sql',
    own: false,
    topic: 'Buscar por cómo empieza un texto',
    lesson: {
      demo: {
        say: 'Palabra nueva: LIKE. Busca textos que se parezcan. Mira los que van con sobre.',
        parts: [
          { code: 'SELECT sender', means: 'Muestra quién lo mandó' },
          { code: 'FROM messages', means: 'de todos los mensajes' },
          {
            code: "WHERE address LIKE 'https://%'",
            means: 'donde la dirección empiece así. El % quiere decir «y lo que siga»',
          },
        ],
        saw: 'Dos, y por eso no pudiste leerlos. La s de https es de «seguro».',
      },
      fill: {
        say: '¿Quién mandó una clave? Busca los que empiecen con clave. No olvides las comillas ni el %.',
        before: 'SELECT sender FROM messages WHERE body LIKE ',
        answer: "'clave%'",
        after: '',
        strict: false,
        win: 'Nova. Mandó la clave de la torre a la vista de todos.',
      },
    },
    say: 'Ahora tú. ¿Cuáles viajaron sin sobre?',
    task: "Muestra sender y address donde address empiece con 'http://'.",
    win: 'Tres mensajes abiertos. Cualquiera en el camino pudo leerlos, sin forzar nada.',
    hints: ["Es como el ejemplo, pero con 'http://%', sin la s.", "WHERE address LIKE 'http://%'"],
    reference: "SELECT sender, address FROM messages WHERE address LIKE 'http://%'",
    note: [
      'LIKE busca textos parecidos; % significa «lo que sea».',
      'Con http cualquiera en el camino puede leer lo que mandas. Con https va cifrado.',
    ],
  },
  {
    id: 'm-rueda',
    kind: 'dial',
    topic: 'Un truco no es un cifrado',
    plain: 'hay pan en la mesa',
    shift: 7,
    say: 'Sol mandó otro, pero corrió las letras para esconderlo. Gira la rueda hasta que se lea.',
    wrong: 'Eso todavía no es español. Sigue girando.',
    win: 'Te tomó segundos. Solo hay 25 vueltas posibles, y cualquiera puede probarlas todas.',
    note: [
      'Correr las letras se llama cifrado César. Se rompe probando todas las vueltas.',
      'Un cifrado de verdad tiene tantas claves posibles que no alcanza la vida para probarlas.',
    ],
  },
  {
    id: 'm-sobre',
    kind: 'choice',
    topic: 'Cifrar lo que viaja',
    say: '¿Cómo hacemos para que nadie los lea en el camino?',
    options: [
      {
        text: 'Correr las letras, pero más lugares',
        reply: 'Acabas de leer uno así girando una rueda. Más vueltas no lo hacen más difícil.',
      },
      { text: 'Mandarlos de noche, cuando nadie mira', reply: 'De noche fue cuando los leyeron.' },
      { text: 'Cifrar todo el camino con https', reply: '', ok: true },
    ],
    win: 'Eso. Quien escuche verá que mandaste algo, pero no qué dice.',
    note: [
      'https cifra el camino entre tu aparato y el sitio.',
      'El candado no dice que el sitio sea honesto: solo que nadie lee en medio.',
      'No inventes tu propio cifrado. Usa uno conocido y probado.',
    ],
  },
  {
    id: 'm-probar',
    kind: 'door',
    topic: 'Comprobar el cifrado',
    say: '',
    away: 'Ve con los drones e intenta leer el mensaje de Nova.',
    go: 'Ir a comprobarlo',
    verb: 'Intentar leerlo',
    tries: [
      {
        objective: 'Intenta leer el mensaje de Nova',
        hint: 'Antes se leía completo. Acércate y pulsa E.',
        target: 3,
        ids: [3],
        wrong: 'También va cerrado. Falta el de Nova, que llevaba la clave.',
        line: '',
      },
    ],
    win: '«q9#x&V…». Puras letras revueltas. Nova pide que olvides la clave que leíste.',
    note: ['Compruébalo como lo haría quien espía: mirando lo que pasa por el camino.'],
  },
  {
    id: 'm-guardar',
    kind: 'choice',
    topic: 'Cómo se guarda una contraseña',
    say: 'Falta algo. El correo guarda las contraseñas en esta libreta. ¿Qué hacemos con ella?',
    message: 'Libreta del correo · nova: luna7 · sol: pan · bit: calcetin13',
    options: [
      {
        text: 'Esconder mejor la libreta',
        reply: 'El día que la encuentren, las leen todas. Y mucha gente repite su contraseña.',
      },
      {
        text: 'Cifrarla con una llave',
        reply: 'Mejor, pero quien consiga la llave las lee todas. El correo no necesita leerlas, solo comprobarlas.',
      },
      { text: 'Guardar solo la huella de cada una', reply: '', ok: true },
    ],
    win: 'Al entrar, se calcula tu huella y se compara. De la huella no se regresa a la contraseña.',
    note: [
      'Esa huella se llama hash. A cada una se le agrega un texto al azar, la sal, para que dos contraseñas iguales no se parezcan.',
      'Se usan funciones lentas hechas para esto, como Argon2 o bcrypt.',
      'Si un sitio puede mandarte tu contraseña por correo, la está guardando mal.',
    ],
  },
];
const RULE = SHARED.findIndex((s) => s.id === 'm-sobre');
const progress = progressStore('crypto', ALL, SHARED.length);

export const CRYPTO_STOP: DoorStop = {
  id: 'cifrado',
  mission: 'cifrado-1',
  stage: ROOF_STAGE,
  table: 'messages',
  rows: MESSAGES,
  name: (id) => TITLES[id],
  title: 'sender',
  secret: true,
  legend: 'Etiquetas de los mensajes (messages)',
  columns: [
    { code: 'sender', means: 'quién lo mandó: tu, sol, nova, pixel o bit' },
    { code: 'address', means: 'a qué dirección iba' },
    { code: 'body', means: 'qué dice' },
    { code: 'sent_at', means: 'a qué hora salió' },
  ],
  steps: (slot) => [...SHARED, OWN[slot]],
  note: noteOf('sobre'),
  ...progress,
  intro: [
    { who: 'bit', text: 'Sube a la azotea. Por aquí pasan los drones que llevan los mensajes de la ciudad.' },
    { who: 'tu', text: '¿Y se pueden leer? ¿Así nada más?' },
    { who: 'bit', text: 'Los que van sin sobre, sí. Detuve cinco de anoche. Léelos y dime si te parece normal.' },
  ],
  outro: [
    { who: 'bit', text: 'Con la clave de Nova se entra a la torre. Ahí vive el registro de toda la ciudad.' },
    { who: 'tu', text: 'Entonces ahí dice quién fue.' },
    { who: 'bit', text: 'Seguro. Lo raro es que nadie lo haya leído. Debió sonar una alarma.' },
  ],
  setup: () => messagesSql(MESSAGES),
  make: (seed) => messagesSql(makeMessages(seed)),
  look: {
    need: 3,
    objective: 'Intenta leer 3 mensajes',
    hint: 'Ponte debajo de un dron y pulsa E.',
    early: 'Primero intenta leer los mensajes de 3 drones.',
    first: 'Usa la radio para preguntar por todos',
    verb: 'Intentar leerlo',
    line: (_, shut) =>
      shut ? 'Va cerrado. Se sabe quién lo manda, pero no qué dice.' : 'Se lee completo, y no era para ti.',
  },
  copied: 'Con estos mensajes sale, pero con otros fallaría. Escribe las condiciones, no los nombres.',
  scene: ({ index, looked, solved }) =>
    index > RULE || (index === RULE && solved)
      ? { closed: ALL, red: [] }
      : { closed: ALL.filter((id) => !OPEN.includes(id)), red: OPEN.filter((id) => index > 0 || looked.includes(id)) },
};
