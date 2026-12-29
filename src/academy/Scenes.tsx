import type { ReactNode } from 'react';
import type { Light } from './judge';
import './scenes.css';

// Las escenas de los distritos 1 a 8. Cada caso es algo del lugar: si el código acierta, funciona; si no, se ve cómo falla.
// Todas son una lista con las mismas clases (on / off), así que el juez, el sonido y el lector de pantalla no distinguen una de otra.
type Item = { l: Light; i: number; ran: boolean };
type Art = { name: string; item: (x: Item) => ReactNode; /** Lo que rodea a la lista. */ back?: ReactNode };
const Label = ({ l, ran }: Item) => (
  <span className="sc-t">
    <b>{l.label}</b>
    {ran && l.got && <em title={l.got}>{l.got}</em>}
  </span>
);
const hue = (i: number) => ({ '--k': [350, 45, 165, 205, 280, 20, 120][i % 7] }) as React.CSSProperties;

const ART: Record<number, Art> = {
  1: {
    // Terminal que revive: cada caso es una línea de arranque.
    name: 'boot',
    back: (
      <div className="sc-crt" aria-hidden="true">
        <i />
        <p>NULL//CITY BIOS 0.2</p>
        <p className="sc-ready">CIUDAD EN LÍNEA</p>
      </div>
    ),
    item: (x) => (
      <>
        <span className="sc-mark" aria-hidden="true">
          {x.ran ? (x.l.on ? '[ OK ]' : '[FALLA]') : '[ ·· ]'}
        </span>
        <Label {...x} />
      </>
    ),
  },
  2: {
    // Cruce: un carril por caso. La señal dice si se pasa, no un color: a veces la respuesta misma es «rojo».
    name: 'gate',
    item: (x) => (
      <>
        <Label {...x} />
        <svg viewBox="0 0 300 44" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
          <path d="M0 40H300" stroke="#4b4860" strokeWidth="2" />
          <path d="M6 32H294" stroke="#8a86a0" strokeWidth="2" strokeDasharray="14 12" />
          <g className="car" style={hue(x.i)}>
            <path d="M4 24h8l7-10h18l8 10h7v10H4z" />
            <path d="M21 16h7v7h-12zM30 16h6l5 7h-11z" fill="#0b0c18" />
            <circle cx="14" cy="35" r="5" fill="#0b0c18" stroke="#c3bfcf" strokeWidth="2" />
            <circle cx="42" cy="35" r="5" fill="#0b0c18" stroke="#c3bfcf" strokeWidth="2" />
            <path d="M52 27h3v4h-3z" fill="#fff3c4" />
          </g>
          <path d="M188 28h4v12h-4z" fill="#8a86a0" />
          <circle className="post" cx="190" cy="19" r="11" />
          <path className="pass" d="M184 19l4 5 8-9" />
          <path className="halt" d="M185 14l10 10M195 14l-10 10" />
          <path d="M150 12h7v28h-7z" fill="#8a86a0" />
          <path
            className="arm"
            d="M106 14h48v6h-48z"
            fill="#ff6b6b"
            stroke="#fff"
            strokeWidth="1"
            strokeDasharray="8 6"
          />
        </svg>
      </>
    ),
  },
  3: {
    // Mercado: un puesto por caso, con su toldo y su mercancía.
    name: 'stall',
    item: (x) => (
      <>
        <svg viewBox="0 0 96 78" aria-hidden="true" style={hue(x.i)}>
          <path className="wood" d="M8 28h5v46H8zM83 28h5v46h-5z" />
          <path className="inside" d="M13 30h70v26H13z" />
          <g className="goods">
            <path d="M20 44h14v12H20z" />
            <circle cx="48" cy="49" r="7" />
            <path d="M62 42h12l3 14H59z" />
          </g>
          <path className="wood" d="M4 56h88v7H4z" />
          <path className="wood" d="M10 63h76v12H10z" opacity=".7" />
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <path key={n} className={n % 2 ? 'aw2' : 'aw'} d={`M${3 + n * 15} 10h15v17a7.5 7.5 0 0 1-15 0z`} />
          ))}
          <path className="aw" d="M10 4h76l7 6H3z" />
          <circle className="bulb" cx="48" cy="35" r="3.5" />
        </svg>
        <Label {...x} />
      </>
    ),
  },
  4: {
    // Antenas: la señal sale solo si el método cumple.
    name: 'mast',
    item: (x) => (
      <>
        <svg viewBox="0 0 90 92" aria-hidden="true">
          <g className="waves">
            <path d="M33 24a16 16 0 0 1 0-20M57 24a16 16 0 0 0 0-20" />
            <path d="M24 31a28 28 0 0 1 0-34M66 31a28 28 0 0 0 0-34" />
            <path d="M15 38a40 40 0 0 1 0-48M75 38a40 40 0 0 0 0-48" />
          </g>
          <path
            d="M45 16L29 88M45 16l16 72M41 34h8M37 50h16M34 66h22M41 34l12 16M49 34L37 50M37 50l19 16M53 50L34 66M34 66l27 22M56 66L29 88"
            stroke="#9aa6c4"
            strokeWidth="2.5"
            fill="none"
          />
          <circle className="tip" cx="45" cy="14" r="6" />
          <path d="M22 88h46v4H22z" fill="#5b6484" />
        </svg>
        <Label {...x} />
      </>
    ),
  },
  5: {
    // Taller: un robot por caso. Sin acertar, sus piezas siguen en el piso.
    name: 'robot',
    item: (x) => (
      <>
        <svg viewBox="0 0 92 100" aria-hidden="true" style={hue(x.i)}>
          <g className="legs">
            <path d="M31 74h9v18h-9zM52 74h9v18h-9z" />
            <path d="M27 90h16v6H27zM49 90h16v6H49z" className="dark" />
          </g>
          <g className="arms">
            <path d="M12 44h10v26H12zM70 44h10v26H70z" />
          </g>
          <g className="torso">
            <path d="M24 40h44v36H24z" />
            <path className="dark" d="M32 48h28v14H32z" />
            <path className="heart" d="M36 52h6v6h-6zM46 52h10v2H46zM46 56h7v2h-7z" />
          </g>
          <g className="head">
            <path d="M28 14h36v24H28z" />
            <path className="dark" d="M33 19h26v13H33z" />
            <path className="eyes" d="M37 22h6v6h-6zM49 22h6v6h-6z" />
            <path d="M44 6h4v8h-4z" />
            <circle className="heart" cx="46" cy="5" r="4" />
          </g>
          <path className="floor" d="M4 96h84v3H4z" />
        </svg>
        <Label {...x} />
      </>
    ),
  },
  6: {
    // Biblioteca: un libro por caso, en su lugar o caído.
    name: 'book',
    item: (x) => (
      <span className="sc-vol" style={hue(x.i)}>
        <Label {...x} />
      </span>
    ),
  },
  7: {
    // Neón: el resultado es lo que dice el letrero.
    name: 'neon',
    item: (x) => (
      <span className="sc-tube" style={hue(x.i)}>
        <Label {...x} />
      </span>
    ),
  },
  8: {
    // Metro: una línea por caso; el tren llega o se queda a medio túnel.
    name: 'metro',
    item: (x) => (
      <>
        <Label {...x} />
        <svg viewBox="0 0 300 34" aria-hidden="true" style={hue(x.i)}>
          <path className="rail" d="M8 24H292" />
          <g className="stops">
            {[8, 79, 150, 221].map((cx) => (
              <circle key={cx} cx={cx} cy="24" r="5" />
            ))}
            <circle className="last" cx="288" cy="24" r="8" />
          </g>
          <g className="train">
            <path d="M0 6h50q8 0 8 9v6H0z" />
            <path d="M6 9h9v6H6zM19 9h9v6h-9zM32 9h9v6h-9z" fill="#0b0c18" />
            <path d="M52 13h6v4h-6z" fill="#fff3c4" />
          </g>
        </svg>
      </>
    ),
  },
};
export const hasScene = (n: number) => n in ART;

export function Scene({
  n,
  name,
  lights,
  ran,
  run,
  lit,
}: {
  n: number;
  name: string;
  lights: Light[];
  /** Ya se ejecutó. */ ran: boolean;
  run: number;
  /** El letrero está encendido. */ lit: boolean;
}) {
  const art = ART[n];
  return (
    <div
      className={`sc sc-${art.name}`}
      data-testid="ac-scene"
      data-scene={art.name}
      style={{ '--count': lights.length } as React.CSSProperties}
    >
      <span className={`ac-sign ${lit ? 'on' : ''}`}>{name}</span>
      {art.back}
      <ul key={run} data-testid="ac-lights">
        {lights.map((l, i) => (
          <li
            key={i}
            className={ran ? (l.on ? 'on' : 'off') : undefined}
            data-on={l.on}
            style={{ '--i': i } as React.CSSProperties}
          >
            {art.item({ l, i, ran })}
          </li>
        ))}
      </ul>
    </div>
  );
}
