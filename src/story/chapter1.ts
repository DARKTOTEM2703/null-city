// Capítulo 1: «La noche sin nombres». Guion y objetivos como datos puros (sin React ni Phaser).
// Regla de diseño: en cada momento hay UN objetivo y siempre existe un camino hacia él, también en solitario.

export type StoryStep = 'wake' | 'pet' | 'nova' | 'tia' | 'vault' | 'clue' | 'computer' | 'end' | 'done';
export const STORY_STEPS: StoryStep[] = ['wake', 'pet', 'nova', 'tia', 'vault', 'clue', 'computer', 'end', 'done'];

export type Where = 'home' | 'city' | 'cafe' | 'roof' | 'balcony';
/** Nombres de zonas de interacción existentes en cada escena. */
export type Target =
  | 'pet'
  | 'door'
  | 'computer-ada'
  | 'nova'
  | 'cafe-door'
  | 'home-door'
  | 'tia'
  | 'exit'
  | 'console'
  | 'radio'
  | 'terminal'
  | 'eco'
  | `crate-${number}`
  | `session-${number}`
  | '';
export type Speaker = 'narrador' | 'tu' | 'bit' | 'nova' | 'tia' | 'eco';
export type Line = { who: Speaker; text: string };
export type SceneId = 'wake' | 'pet' | 'nova' | 'tia' | 'clue' | 'computer';

/** {nombre} se sustituye por el nombre visible de quien juega. */
export const SCENES: Record<SceneId, Line[]> = {
  wake: [
    { who: 'narrador', text: '02:17 a. m. La lluvia te despierta. No hay luz en toda la cuadra.' },
    { who: 'tu', text: '¿Cómo se llamaba esta calle? Llevo años viviendo aquí. Debería saberlo.' },
    { who: 'narrador', text: 'Algo pequeño choca contra tu pie. Dos ojos cian parpadean en la oscuridad.' },
  ],
  pet: [
    { who: 'bit', text: '¡Despertaste! Te llamé catorce veces. Bueno, trece. Una fue a la lámpara.' },
    { who: 'tu', text: 'Bit, ¿qué está pasando?' },
    {
      who: 'bit',
      text: 'Alguien borró la memoria de la ciudad: nombres, cuentas, pedidos. Todo lo que vivía en una base de datos.',
    },
    { who: 'bit', text: 'Yo estoy bien porque anoto todo en una libreta. De papel. Anda, ríete ahora.' },
    { who: 'bit', text: 'Afuera hay una técnica, Nova. Lleva una hora gritándole a una radio. Sal por la puerta.' },
  ],
  nova: [
    { who: 'nova', text: 'Alguien que todavía camina derecho. Perfecto. Soy Nova, de mantenimiento.' },
    { who: 'nova', text: 'Esto no fue una falla. A las 02:17 alguien entró y borró la ciudad, barrio por barrio.' },
    { who: 'tu', text: '¿Se puede recuperar?' },
    {
      who: 'nova',
      text: 'Quedan copias sueltas, pero hay que saber preguntarles. A mí se me dan los cables, no las preguntas.',
    },
    {
      who: 'nova',
      text: 'Empieza por el Café Lúmen, el del toldo rojo. Tía Pixel tiene una copia y ninguna paciencia.',
    },
  ],
  tia: [
    { who: 'tia', text: 'Cuidado con el escalón. No lo veo, pero sé que está ahí.' },
    {
      who: 'tia',
      text: 'Mitad café, mitad tienda de cables: así pago la renta. Y hoy no recuerdo qué me queda en el almacén.',
    },
    { who: 'tu', text: 'Nova dice que usted tiene una copia de los datos.' },
    {
      who: 'tia',
      text: 'En esa pantalla. Yo le grito y no contesta. Ya saqué las cajas al piso: abre algunas y verás.',
    },
  ],
  clue: [
    { who: 'tia', text: '¡Las luces! Mira nada más. Y ya sé qué pedir: cables y ratones.' },
    {
      who: 'tia',
      text: 'Espera. Hay otra línea en el registro, y no es mía. 02:17. Alguien entró a la memoria de la ciudad.',
    },
    { who: 'tu', text: '¿Dice desde dónde?' },
    { who: 'tia', text: 'Sí. Desde tu departamento.' },
  ],
  computer: [
    { who: 'narrador', text: 'La pantalla se enciende sola. Alguien usó tu sesión a las 02:16.' },
    { who: 'narrador', text: '«BORRAR MEMORIA DE LA CIUDAD: confirmado. Usuario: {nombre}».' },
    { who: 'bit', text: 'Eh… mi libreta dice que a esa hora dormías. Yo te vi. Roncabas.' },
    { who: 'tu', text: 'Entonces alguien usó mi nombre.' },
    { who: 'bit', text: 'Y todavía tiene la sesión abierta.' },
  ],
};

export type Guide = { objective: string; hint: string; target: Target };
const go = (objective: string, hint: string, target: Target): Guide => ({ objective, hint, target });
const MOVE = 'Camina con WASD o las flechas. Pulsa E cuando estés cerca.';

/** Cómo llegar de un lugar a otro usando solo puertas. */
function route(where: Where, dest: 'home' | 'city' | 'cafe', objective: string): Guide {
  if (where === 'city')
    return go(
      objective,
      dest === 'cafe' ? 'Es la puerta junto al toldo rojo, a la izquierda.' : 'Tu puerta es la del arco iluminado.',
      dest === 'cafe' ? 'cafe-door' : 'home-door',
    );
  if (where === 'home') return go(objective, 'Sal por la puerta de abajo.', 'door');
  return go(objective, 'Sal a la calle por la puerta de abajo.', 'exit');
}

export function guideFor(step: StoryStep, where: Where): Guide | null {
  switch (step) {
    case 'pet':
      return where === 'home'
        ? go('Habla con Bit, tu gato-robot', MOVE, 'pet')
        : route(where, 'home', 'Vuelve a casa con Bit');
    case 'nova':
      if (where === 'city') return go('Habla con Nova', 'Está en medio de la calle, junto a la radio.', 'nova');
      return route(where, 'city', 'Sal a la calle y busca a Nova');
    case 'tia':
    case 'vault':
      if (where === 'cafe')
        return go(
          step === 'tia' ? 'Habla con Tía Pixel' : 'Averigua qué se agotó en el almacén',
          'Acércate a la barra y pulsa E.',
          'tia',
        );
      return route(where, 'cafe', 'Entra al Café Lúmen');
    case 'computer':
      return where === 'home'
        ? go('Revisa tu computadora', 'Está en el escritorio, arriba.', 'computer-ada')
        : route(where, 'home', 'Vuelve a tu departamento');
    default:
      return null; // wake, clue y end son escenas; done es exploración libre
  }
}

/** Escena que debe reproducirse sola al entrar en un paso. */
export const autoScene = (step: StoryStep): SceneId | null => (step === 'wake' || step === 'clue' ? step : null);

/** Escena que se abre al interactuar con un objetivo; null si ese objetivo no toca todavía. */
export function sceneForTarget(step: StoryStep, target: string): SceneId | null {
  if (step === 'pet' && target === 'pet') return 'pet';
  if (step === 'nova' && target === 'nova') return 'nova';
  if (step === 'tia' && target === 'tia') return 'tia';
  if (step === 'computer' && target.startsWith('computer-')) return 'computer';
  return null;
}

const AFTER: Record<SceneId, StoryStep> = {
  wake: 'pet',
  pet: 'nova',
  nova: 'tia',
  tia: 'vault',
  clue: 'computer',
  computer: 'end',
};
export const afterScene = (scene: SceneId): StoryStep => AFTER[scene];

/** Frase corta si se toca algo fuera de turno: nunca silencio ni una pantalla ajena a la historia. */
export function idleLine(target: string): Line | null {
  if (target === 'pet')
    return { who: 'bit', text: 'Prrr. Es decir: sistema estable. Sigue la flecha, yo cuido la casa.' };
  if (target === 'nova') return { who: 'nova', text: 'Sigo con los cables. Tú ve por las preguntas.' };
  if (target === 'tia') return { who: 'tia', text: 'Gracias por las luces. El té va por la casa.' };
  if (target.startsWith('computer-'))
    return { who: 'narrador', text: 'La pantalla está negra. Todavía no hay nada que ver aquí.' };
  if (target === 'terminal') return { who: 'narrador', text: 'El terminal parpadea: «MEMORIA NO DISPONIBLE».' };
  if (target === 'radio') return { who: 'narrador', text: 'Solo se oye la lluvia. Y a alguien muy lejos, tarareando.' };
  if (target === 'relay') return { who: 'narrador', text: 'El relé zumba. Nova parece tenerlo bajo control.' };
  return null;
}

const key = (playerId: string) => `nullcity:story:chapter1:${playerId}`;
export function loadStory(playerId: string): StoryStep {
  try {
    const v = localStorage.getItem(key(playerId)) as StoryStep | null;
    return v && STORY_STEPS.includes(v) ? v : 'wake';
  } catch {
    return 'wake';
  }
}
export function saveStory(playerId: string, step: StoryStep) {
  try {
    localStorage.setItem(key(playerId), step);
  } catch {
    /* sin almacenamiento la historia sigue en memoria */
  }
}

/** Último lugar, para continuar donde se quedó. Es de este navegador, igual que el avance de la historia. */
const PLACES_SAVED: Where[] = ['home', 'city', 'cafe', 'roof', 'balcony'];
const placeKey = (playerId: string) => `nullcity:story:place:${playerId}`;
export function loadPlace(playerId: string): Where {
  try {
    const v = localStorage.getItem(placeKey(playerId)) as Where | null;
    return v && PLACES_SAVED.includes(v) ? v : 'home';
  } catch {
    return 'home';
  }
}
export function savePlace(playerId: string, place: Where) {
  try {
    localStorage.setItem(placeKey(playerId), place);
  } catch {
    /* sin almacenamiento se vuelve a casa */
  }
}
