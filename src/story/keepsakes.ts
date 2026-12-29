// Recuerdos: uno por cada misión terminada. Salen del avance ya guardado en la cuenta; no se compran ni acreditan dominio.
import { FINALE_MISSION, STREET } from './finale';

export type Keepsake = { mission: string; name: string; what: string };
export const KEEPSAKES: Keepsake[] = [
  { mission: 'datavault-1', name: 'Lista de Tía Pixel', what: 'Lo que hay que pedir: cables y ratones.' },
  { mission: 'sesion-1', name: 'Llave nueva', what: 'La anterior la tenía alguien más.' },
  { mission: 'permisos-1', name: 'Regla de la puerta', what: 'Qué casa es y de quién es. Las dos cosas.' },
  { mission: 'inyeccion-1', name: 'Formulario de las 02:11', what: 'Alguien escribió código donde iba un nombre.' },
  { mission: 'config-1', name: 'Cable de más', what: 'Estaba detrás del panel. Servía para escuchar.' },
  { mission: 'cifrado-1', name: 'Sobre cerrado', what: 'Lo que va adentro ya no se lee en el camino.' },
  { mission: 'huellas-1', name: 'Registro de la noche', what: 'Todo lo que pasó, en orden.' },
  { mission: FINALE_MISSION, name: 'Letrero de la esquina', what: `Dice «${STREET}».` },
];
export const keepsakesFor = (done: (mission: string) => boolean) => KEEPSAKES.filter((k) => done(k.mission));
