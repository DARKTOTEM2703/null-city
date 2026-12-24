// «La sesión abierta»: primera parada de ciberseguridad. Datos y reglas puras, sin React ni Phaser.
// La idea central: una sesión es una puerta que ya abriste. Todas las del jugador se ven en el piso de su casa.
import { mulberry32 } from '../datavault/datasets';
import type { Lesson } from '../datavault/quest';
import type { Row } from '../labs/sqlChallenges';
import type { Line } from '../story/chapter1';

export type Session = { id: number; device: string; place: string; last_used: string; days_open: number };
/** La que usó el intruso. */
export const INTRUDER = 3;
export const SESSIONS: Session[] = [
  { id: 1, device: 'Tu computadora', place: 'casa', last_used: '01:40', days_open: 0 },
  { id: 2, device: 'Tu teléfono', place: 'casa', last_used: '23:05', days_open: 2 },
  { id: INTRUDER, device: 'Terminal de la calle', place: 'calle', last_used: '02:16', days_open: 21 },
  { id: 4, device: 'Tableta del café', place: 'cafe', last_used: '19:30', days_open: 9 },
  { id: 5, device: 'Consola vieja', place: 'casa', last_used: '08:10', days_open: 45 },
];
/** Base de cada puerta en el piso de la sala (900×500), entre los escritorios y la entrada. */
export const DOORS = SESSIONS.map((s, i) => ({ id: s.id, x: 304 + i * 73, y: i % 2 ? 284 : 274 }));

const text = (v: string) => `'${v.replace(/'/g, "''")}'`;
export const sessionsSql = (rows: Session[]) => `CREATE TABLE sessions (id INTEGER PRIMARY KEY, device TEXT NOT NULL UNIQUE, place TEXT NOT NULL, last_used TEXT NOT NULL, days_open INTEGER NOT NULL);
INSERT INTO sessions VALUES ${rows.map((s) => `(${s.id},${text(s.device)},${text(s.place)},${text(s.last_used)},${s.days_open})`).join(',')};`;

/** Otras cuentas ficticias: una respuesta con los nombres copiados falla aquí. Los días no se repiten, para que el orden sea único. */
export function makeSessions(seed: number): Session[] {
  const rnd = mulberry32(seed);
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const devices = ['Reloj', 'Radio de Nova', 'Impresora', 'Tableta', 'Pantalla del taller', 'Teléfono viejo', 'Quiosco', 'Terminal'];
  // 5, 6, 7 y 8 están siempre: distinguen «más de» de «desde».
  const days = [5, 6, 7, 8, 1 + Math.floor(rnd() * 3), 12 + Math.floor(rnd() * 20), 40 + Math.floor(rnd() * 20)].sort(() => rnd() - 0.5);
  return days.map((days_open, i) => ({ id: i + 1, device: devices[i], place: pick(['casa', 'calle', 'cafe']), last_used: i < 2 ? '02:16' : pick(['02:16', '08:00', '14:30', '21:45']), days_open }));
}

export type Lit = { order: number; label: string };
export function litDoors(rows: Row[]): Map<number, Lit> {
  const lit = new Map<number, Lit>();
  rows.forEach((row, i) => {
    const entries = Object.entries(row);
    const hit = SESSIONS.find((s) => !lit.has(s.id) && entries.length > 0 && entries.every(([k, v]) => k in s && String(s[k as keyof Session]) === String(v)));
    if (hit) lit.set(hit.id, { order: i + 1, label: entries.map(([, v]) => String(v)).join(' · ') });
  });
  return lit;
}

/** null si la respuesta sirve; si no, lo que diría Bit al ver las puertas. */
export function checkDoors(got: Row[], want: Row[], strict: boolean): string | null {
  const g = [...litDoors(got).keys()], w = [...litDoors(want).keys()];
  if (!got.length) return 'No se encendió ninguna. Ninguna puerta cumple eso.';
  if (!g.length) return 'Contestó algo, pero no son puertas de aquí. Pide las etiquetas tal cual.';
  const missing = w.filter((id) => !g.includes(id)).length, extra = g.filter((id) => !w.includes(id)).length;
  if (extra && !missing) return extra === 1 ? 'Casi. Se encendió una puerta de más.' : `Se encendieron ${extra} puertas de más.`;
  if (missing && !extra) return missing === 1 ? 'Casi. Falta una puerta.' : `Faltan ${missing} puertas.`;
  if (missing) return 'Esas no son. Revisa la condición después de WHERE.';
  const gc = Object.keys(got[0]), wc = Object.keys(want[0]);
  const lacking = wc.find((c) => !gc.includes(c));
  if (lacking) return `Es esa puerta, pero me falta ver «${lacking}».`;
  if (!strict) return null;
  if (gc.length > wc.length) return 'Vas bien, pero me enseñas etiquetas que no pedí.';
  if (gc.join() !== wc.join()) return `Son las etiquetas correctas, pero las pedí así: ${wc.join(', ')}.`;
  if (g.join() !== w.join()) return 'Son esas, pero no en ese orden. Mira los números.';
  return null;
}

type Base = { id: string; topic: string; say: string; win: string; /** Lo que queda en la bitácora. */ note: string[] };
export type SqlStep = Base & { kind: 'sql'; own: boolean; task: string; lesson?: Lesson; hints: string[]; reference: string };
export type Option = { text: string; reply: string; ok?: true; /** El intruso vuelve a entrar un momento. */ fooled?: true };
export type ChoiceStep = Base & { kind: 'choice'; message?: string; options: Option[] };
export type DoorStep = Base & { kind: 'door'; objective: string };
export type Step = SqlStep | ChoiceStep | DoorStep;

const expired = { kind: 'sql', own: true, id: 's-caducan', topic: 'Las sesiones caducan', say: 'Este va por tu cuenta. Quedan puertas que abriste hace días y ya no usas. ¿Cuáles?', win: 'Y se cerraron solas. Eso es una sesión que caduca: ya nadie tiene que acordarse.', note: ['Una sesión olvidada es una puerta que nadie vigila.', 'Por eso los sistemas las cierran después de cierto tiempo.'] } as const;
const OWN: Record<'owner' | 'guest', SqlStep> = {
  owner: { ...expired, note: [...expired.note], task: 'Muestra device y days_open donde days_open sea más de 7, de menos a más días.', hints: ['Más de 7 se escribe days_open > 7.', 'Al final: ORDER BY days_open'], reference: 'SELECT device, days_open FROM sessions WHERE days_open > 7 ORDER BY days_open' },
  guest: { ...expired, note: [...expired.note], task: 'Muestra device y place donde days_open sea más de 5, en orden alfabético por device.', hints: ['Más de 5 se escribe days_open > 5.', 'Al final: ORDER BY device'], reference: 'SELECT device, place FROM sessions WHERE days_open > 5 ORDER BY device' },
};
const SHARED: Step[] = [
  {
    id: 's-buscar', kind: 'sql', own: false, topic: 'Qué es una sesión',
    lesson: {
      demo: { say: 'Cada puerta es una sesión. Así pregunto cuáles están en tu casa.', parts: [{ code: 'SELECT device', means: 'Muestra el aparato' }, { code: 'FROM sessions', means: 'de todas las sesiones' }, { code: "WHERE place = 'casa'", means: 'solo donde el lugar sea casa. El texto va entre comillas simples' }], saw: 'Tres puertas, todas de tu casa. Nada raro.' },
      fill: { say: 'Ahora la que dejaste abierta en el café. Escribe cafe, sin acento, con sus comillas.', before: 'SELECT device FROM sessions WHERE place = ', answer: "'cafe'", after: '', strict: false, win: 'Esa es la tableta donde pides tu té. Tampoco fue.' },
    },
    say: 'Ahora tú. Alguien entró a las 02:16. ¿Por cuál puerta?', task: "Muestra device y place donde last_used sea '02:16'.",
    win: 'La terminal de la calle. La abriste tú hace 21 días y nunca la cerraste. No le hizo falta tu contraseña.',
    hints: ["Es como el ejemplo, pero con last_used = '02:16'.", 'Pide dos etiquetas: device, place'], reference: "SELECT device, place FROM sessions WHERE last_used = '02:16'",
    note: ['Entras una vez con tu contraseña y el sistema deja la puerta abierta: eso es una sesión.', 'Quien usa esa sesión entra como si fueras tú, sin saber tu contraseña.'],
  },
  {
    id: 's-clave', kind: 'choice', topic: 'Una buena contraseña',
    say: 'Cambiemos la contraseña de tu cuenta. Estas tres son inventadas. ¿Cuál pondrías?',
    options: [
      { text: 'bit2024', reply: 'Corta y con mi nombre. Me halaga, pero es de las primeras que alguien probaría.' },
      { text: 'La misma que usas en el café', reply: 'Si un día se filtra en el café, también abre tu casa. Una distinta para cada lugar.' },
      { text: 'lluvia-cobre-tetera-mapa', reply: '', ok: true },
    ],
    win: 'Larga y solo para esta cuenta. Pero mira el piso: la puerta de la calle sigue en rojo. Quien ya entró, sigue adentro.',
    note: ['Larga, difícil de adivinar y distinta en cada cuenta.', 'Cambiarla no siempre saca a quien ya entró. Hay que cerrar también las sesiones.', 'Nunca escribas una contraseña real en un juego o en un chat.'],
  },
  {
    id: 's-cerrar', kind: 'door', topic: 'Cerrar una sesión', objective: 'Cierra la puerta de la calle', say: '',
    win: 'Se apagó. Quien estaba adentro acaba de quedarse afuera.',
    note: ['Cerrar la sesión apaga esa puerta aunque estés lejos del aparato.', 'Busca en tus cuentas «dispositivos» o «sesiones activas».', 'En una computadora ajena, cierra la sesión antes de irte.'],
  },
  {
    id: 's-codigo', kind: 'choice', topic: 'El segundo paso',
    say: 'Puse un segundo paso: además de la contraseña, se necesita un código que llega a tu teléfono. Y mira lo que acaba de llegar.',
    message: 'Soporte de la ciudad: alguien quiere entrar a tu cuenta. Mándanos tu código de 6 números para bloquearlo.',
    options: [
      { text: 'Mandarles el código', reply: 'Mira la puerta: volvió a entrar, y con tu ayuda. Ya la cerré. El código solo sirve si no sale de tus manos.', fooled: true },
      { text: 'No mandar nada y avisarle a Nova', reply: '', ok: true },
      { text: 'Preguntarles quiénes son', reply: 'Te van a contestar algo muy convincente. Aun así, nadie de soporte necesita tu código.' },
    ],
    win: 'Se quedó afuera. Podía insistir toda la noche, pero le faltaba tu código.',
    note: ['El segundo paso detiene a quien ya tiene tu contraseña.', 'El código no se comparte con nadie, aunque diga que es de soporte.', 'Si te presionan para que te apures, desconfía.'],
  },
];
export const stepsFor = (slot: 'owner' | 'guest'): Step[] => [...SHARED, OWN[slot]];

export const COLUMNS = [
  { code: 'device', means: 'en qué aparato está abierta' },
  { code: 'place', means: 'dónde está: casa, calle o cafe' },
  { code: 'last_used', means: 'a qué hora se usó por última vez' },
  { code: 'days_open', means: 'cuántos días lleva abierta' },
] as const;

export const INTRO: Line[] = [
  { who: 'bit', text: 'El registro dice que fue desde aquí. Pero tú roncabas y yo no tengo pulgares.' },
  { who: 'bit', text: 'Anotó tu dirección porque la cuenta es tuya. Eso no dice quién la usó.' },
  { who: 'tu', text: '¿Y cómo entró sin saber mi contraseña?' },
  { who: 'bit', text: 'Buena pregunta. Voy a proyectar en el piso todas las puertas abiertas a tu nombre. Míralas.' },
];
export const OUTRO: Line[] = [
  { who: 'bit', text: 'Quedaron dos puertas: tu computadora y tu teléfono. Las que sí usas.' },
  { who: 'tu', text: 'Ya sabemos por dónde entró. Falta saber quién.' },
  { who: 'bit', text: 'Y hay algo peor. Con tu cuenta se pudo borrar la ciudad entera. ¿Desde cuándo puedes hacer eso?' },
];

/** Apunte con el formato de /api/notebook. Siempre privado. */
export function sessionNote(step: Step, answer: string) {
  const sql = step.kind === 'sql';
  return {
    category: 'glossary', title: `Seguridad · ${step.topic}`, tags: ['seguridad', 'automático', `sesion-${step.id.slice(2)}`],
    concept: step.topic, district: null, level: null, language: sql ? 'sql' : 'text',
    body: [...step.note.map((n) => (sql ? `-- ${n}` : n)), ...(sql ? ['', `-- ${step.task}`, answer] : [])].join('\n'), reviewOn: '', visibility: 'private' as const, room: '',
  };
}

export const MISSION = 'sesion-1';
const key = (playerId: string) => `nullcity:security:session:${playerId}`;
export type SessionSave = { looked: number[]; step: number };
export function loadSession(playerId: string): SessionSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as SessionSave | null;
    if (v && Array.isArray(v.looked) && Number.isInteger(v.step) && v.step >= 0 && v.step <= SHARED.length) return { looked: v.looked.filter((n) => SESSIONS.some((s) => s.id === n)), step: v.step };
  } catch { /* se empieza de cero */ }
  return null;
}
export const saveSession = (playerId: string, save: SessionSave | null) => {
  try {
    if (save) localStorage.setItem(key(playerId), JSON.stringify(save));
    else localStorage.removeItem(key(playerId));
  } catch { /* sin almacenamiento sigue en memoria */ }
};
