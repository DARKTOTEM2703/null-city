// El final: quién fue y cómo se llama la calle. Se ve una vez al terminar las seis paradas y se puede repetir desde «Tu ruta».
import type { Line } from './chapter1';

export const FINALE_MISSION = 'final-1';
export const STREET = 'Calle del Eco';
/** Desde el balcón, al cerrar la pantalla final. */
export const EPILOGUE: Line[] = [
  { who: 'bit', text: 'Desde aquí se ve toda. ¿Cuentas las ventanas o las cuento yo?' },
  { who: 'tu', text: 'Míralas. Ayer no había ninguna encendida.' },
  { who: 'bit', text: 'Anoté la fecha. En papel, claro.' },
  { who: 'eco', text: 'Aquí Eco, bajito. Si un día quieren ayudarme a elegir qué avisar, estoy en la calle.' },
  { who: 'nova', text: 'Y yo por la radio: quedan veinte distritos a oscuras. Están en «Tu ruta». Trae café.' },
];
/** Ya se puede ver el final. */
export const storyComplete = (done: string[], stops: string[]) => stops.every((id) => done.includes(id));
export const FINALE: Line[] = [
  { who: 'eco', text: 'No corras. Soy Eco. Era la alarma de esta ciudad, antes de que me pusieran en silencio.' },
  { who: 'tu', text: '¿Tú borraste los nombres?' },
  {
    who: 'eco',
    text: 'Encontré las puertas abiertas y avisé. Avisé 412 veces. También avisaba del viento. Ese fue mi error.',
  },
  { who: 'eco', text: 'Hasta te pedí tu código, fingiendo ser de soporte. Quería saber si alguien seguía cayendo.' },
  { who: 'eco', text: 'Pensé que, si faltaban los nombres, alguien por fin iba a revisar las puertas.' },
  { who: 'nova', text: 'Yo te callé. Debí arreglarte, no apagarte.' },
  {
    who: 'bit',
    text: 'Una cosa no quita la otra. Asustaste a toda la ciudad y usaste el nombre de alguien que roncaba.',
  },
  { who: 'eco', text: 'Sí. Tener razón no me daba permiso. Guardé todo: aquí está la copia. Perdón.' },
  { who: 'narrador', text: 'Afuera se enciende un letrero, luego otro. La gente vuelve a llamarse por su nombre.' },
  {
    who: 'tia',
    text: '¡Ya me acordé! Me llamo Pixel Aurora. Qué bonito. Y ya me acordé también de quién me debe tres tés.',
  },
  { who: 'tu', text: 'La calle. Ya sé cómo se llama esta calle.' },
  { who: 'narrador', text: `El letrero de la esquina parpadea y se queda encendido: «${STREET}».` },
];
