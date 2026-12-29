// «Avisos de Eco»: práctica que se abre al terminar la historia. Decidir qué merece despertar a alguien.
// Sin puntaje, cronómetro ni castigo; no acredita dominio ni da monedas.
import { mulberry32 } from '../datavault/datasets';

export type Alert = { id: string; at: string; text: string; wake: boolean; why: string };
export const ALERTS: Alert[] = [
  {
    id: 'permiso',
    at: '03:12',
    text: 'Una cuenta nueva recibió permiso de borrar todo.',
    wake: true,
    why: 'Así empezó aquella noche. Un permiso enorme y a deshoras se revisa ya.',
  },
  {
    id: 'viento',
    at: '01:40',
    text: 'Cambió el viento.',
    wake: false,
    why: 'Esto era lo que no dejaba dormir a Nova. Se anota y ya.',
  },
  {
    id: 'intentos',
    at: '04:05',
    text: '300 contraseñas equivocadas en un minuto, y luego una correcta.',
    wake: true,
    why: 'La última es la que importa: alguien probó muchas y acertó.',
  },
  {
    id: 'una-mal',
    at: '08:10',
    text: 'Sol escribió mal su contraseña una vez.',
    wake: false,
    why: 'A cualquiera le pasa. Si fueran cientos, sería otra cosa.',
  },
  {
    id: 'copia-falla',
    at: '02:00',
    text: 'La copia de seguridad falló por tercera noche seguida.',
    wake: true,
    why: 'Una vez puede esperar a la mañana. Tres noches sin copia es quedarse sin red.',
  },
  {
    id: 'copia-bien',
    at: '02:00',
    text: 'La copia de seguridad terminó bien.',
    wake: false,
    why: 'Buena noticia. Queda en el registro para quien la busque.',
  },
  {
    id: 'lejos',
    at: '03:30',
    text: 'Tía Pixel entró desde el café y, dos minutos después, desde otro país.',
    wake: true,
    why: 'Nadie viaja tan rápido. Una de las dos no es ella.',
  },
  {
    id: 'nuevo-tel',
    at: '18:20',
    text: 'Tía Pixel entró desde un teléfono nuevo y confirmó con su segundo paso.',
    wake: false,
    why: 'Es nuevo, pero demostró quién es. Basta con avisarle a ella.',
  },
  {
    id: 'silencio',
    at: '02:44',
    text: 'La torre dejó de mandar su registro.',
    wake: true,
    why: 'El silencio también es un aviso: así se borran las huellas.',
  },
  {
    id: 'lento',
    at: '13:00',
    text: 'El menú del café tardó dos segundos más de lo normal.',
    wake: false,
    why: 'Molesta, pero nadie corre peligro. Se mira en la mañana.',
  },
  {
    id: 'descarga',
    at: '03:51',
    text: 'Una sola cuenta descargó los datos de toda la calle.',
    wake: true,
    why: 'Nadie necesita leerlo todo de golpe. Puede ser un robo en marcha.',
  },
  {
    id: 'actualiza',
    at: '05:00',
    text: 'El taller instaló la actualización que estaba programada.',
    wake: false,
    why: 'Se esperaba y ocurrió a su hora. No hay nada que hacer.',
  },
  {
    id: 'clave',
    at: '22:15',
    text: 'Alguien publicó por error la clave del correo en el tablón de la calle.',
    wake: true,
    why: 'Aunque la borren, ya se pudo copiar. Se cambia la clave de inmediato.',
  },
  {
    id: 'ventana',
    at: '19:30',
    text: 'Alguien abrió una ventana.',
    wake: false,
    why: 'De estas había 200 aquella noche. Taparon la única importante.',
  },
];
export const ROUND = 5;
/** Cinco avisos con al menos dos de cada tipo, para que no se pueda responder siempre lo mismo. */
export function makeRound(seed: number): Alert[] {
  const rnd = mulberry32(seed),
    mix = <T>(list: T[]) =>
      list
        .map((v) => [rnd(), v] as const)
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => v);
  const loud = mix(ALERTS.filter((a) => a.wake)),
    quiet = mix(ALERTS.filter((a) => !a.wake)),
    many = rnd() < 0.5 ? 2 : 3;
  return mix([...loud.slice(0, many), ...quiet.slice(0, ROUND - many)]);
}
