import type { ReactNode } from 'react';
import type { Light } from './judge';

// Cada caso es algo del lugar: si la respuesta acierta, funciona; si no, se ve cómo falla, también por su forma y no solo por su color.
// Todas las escenas son una lista con las mismas clases (on / off), así que el juez, el sonido y el lector de pantalla no distinguen una de otra.
export type Item = { l: Light; i: number; ran: boolean };
export type Art = {
  name: string;
  item: (x: Item) => ReactNode;
  /** Lo que rodea a la lista. */ back?: ReactNode;
  /** Acomodo común: una fila por caso (textos largos, hasta diez) o piezas sueltas. */ as?: 'rows' | 'tiles';
};
export const Label = ({ l, ran }: Item) => (
  <span className="sc-t">
    <b>{l.label}</b>
    {ran && l.got && <em title={l.got}>{l.got}</em>}
  </span>
);
export const hue = (i: number) => ({ '--k': [350, 45, 165, 205, 280, 20, 120][i % 7] }) as React.CSSProperties;
