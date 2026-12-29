import type { ReactNode } from 'react';
import { Label, hue, type Art, type Item } from './sceneKit';

// Distritos 9 a 20. Cada dibujo trae sus tres estados: quieto, funcionando (.on) y fallando (.off); scenes-east.css decide cuál se ve.
const draw = (box: string, art: (x: Item) => ReactNode) => (x: Item) => (
  <>
    <svg viewBox={`0 0 ${box}`} aria-hidden="true" style={hue(x.i)}>
      {art(x)}
    </svg>
    <Label {...x} />
  </>
);
const cross = (x: number, y: number, r = 6) => (
  <path className="cross" d={`M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}`} />
);
/** Tres piezas y su hueco, centradas en 45,62. */
const SHAPES = ['M31 48h28v28H31z', 'M45 44l18 32H27z', 'M45 46a16 16 0 1 0 .1 0z'];

export const EAST: Record<number, Art> = {
  9: {
    // Bóveda: una gaveta por fila. Abre y deja ver las monedas, o sigue con su candado.
    name: 'vault',
    as: 'rows',
    item: draw('96 44', () => (
      <>
        <path className="hole" d="M2 2h92v40H2z" />
        <g className="coins">
          {[16, 32, 48, 64, 80].map((cx, n) => (
            <circle key={cx} cx={cx} cy={n % 2 ? 13 : 17} r="8" />
          ))}
        </g>
        <g className="front">
          <path className="plate" d="M4 4h88v36H4z" />
          <path className="handle" d="M34 25h28v5H34z" />
          <circle className="key" cx="48" cy="15" r="4" />
        </g>
        <g className="lock">
          <path d="M42 19v-6a6 6 0 0 1 12 0v6" />
          <path className="body" d="M38 19h20v15H38z" />
        </g>
      </>
    )),
  },
  10: {
    // Avenida de mensajes: la carta entra al buzón y sube la bandera, o termina en la banqueta.
    name: 'post',
    as: 'tiles',
    item: draw('90 90', () => (
      <>
        <path className="pole" d="M41 56h8v30h-8zM26 85h38v3H26z" />
        <g className="letter">
          <path className="paper" d="M30 14h34v24H30z" />
          <path className="fold" d="M30 14l17 13 17-13" />
          {cross(47, 26, 8)}
        </g>
        <path className="box" d="M18 58V38a14 14 0 0 1 14-14h34a10 10 0 0 1 10 10v24z" />
        <path className="slot" d="M34 36h28v4H34z" />
        <path className="flag" d="M73 50V34h12v9h-8v7z" />
      </>
    )),
  },
  11: {
    // Torre de oficinas: un piso por caso. Las puertas del elevador abren, o se atoran.
    name: 'lift',
    as: 'rows',
    item: draw('130 46', () => (
      <>
        <path className="wall" d="M0 0h130v46H0z" />
        <path className="win" d="M8 10h16v22H8zM30 10h16v22H30zM52 10h16v22H52z" />
        <path className="cabin" d="M84 6h36v38H84z" />
        <g className="who">
          <circle cx="102" cy="20" r="5" />
          <path d="M94 42V31a8 8 0 0 1 16 0v11z" />
        </g>
        <path className="door left" d="M84 6h18v38H84z" />
        <path className="door right" d="M102 6h18v38h-18z" />
        <path className="tape" d="M80 30l44-14v7L80 37z" />
      </>
    )),
  },
  12: {
    // Cables bajo tierra: el enchufe llega a su contacto, o queda suelto echando chispas.
    name: 'plug',
    as: 'rows',
    item: draw('200 36', () => (
      <>
        <path className="wire" d="M0 18h40M150 18h50" />
        <path className="socket" d="M118 5h30v26h-30z" />
        <path className="pins" d="M118 11h8v4h-8zM118 21h8v4h-8z" />
        <g className="head">
          <path className="wire" d="M-50 18H42" />
          <path className="grip" d="M40 7h22l8 5v12l-8 5H40z" />
          <path className="prong" d="M70 11h12v4H70zM70 21h12v4H70z" />
        </g>
        <path className="spark" d="M96 4l-6 11h8l-6 12M108 8l-4 7h6l-5 9" />
      </>
    )),
  },
  13: {
    // Invernadero: una maceta por caso. Florece o se marchita.
    name: 'garden',
    as: 'tiles',
    item: draw('80 92', () => (
      <>
        <g className="plant">
          <path className="stem" d="M40 66C38 52 42 44 40 30" />
          <path className="leaf" d="M40 54c-14 0-18-8-18-14 10 0 18 4 18 14zM40 48c12 0 16-7 16-12-9 0-16 3-16 12z" />
          <g className="bloom">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="40" cy="14" rx="7" ry="11" transform={`rotate(${a} 40 25)`} />
            ))}
            <circle className="eye" cx="40" cy="25" r="6" />
          </g>
        </g>
        <path className="pot" d="M20 64h40l-5 26H25z" />
        <path className="rim" d="M16 60h48v8H16z" />
      </>
    )),
  },
  14: {
    // Callejón: faroles de papel con cara. Uno roto cuelga de lado.
    name: 'lantern',
    as: 'tiles',
    item: draw('80 100', () => (
      <>
        <path className="rope" d="M0 6q40 10 80 0" />
        <g className="lamp">
          <path className="cord" d="M40 11v12" />
          <path className="cap" d="M28 22h24v6H28zM28 72h24v6H28z" />
          <path className="paper" d="M28 28h24c16 12 16 32 0 44H28c-16-12-16-32 0-44z" />
          <path className="rib" d="M20 38h40M16 50h48M20 62h40" />
          <path className="face" d="M31 44v6M49 44v6M32 57q8 7 16 0" />
          <path className="tear" d="M44 28l-7 14 9 6-8 12 6 12" />
          <path className="cord" d="M40 78v14M35 79v9M45 79v9" />
        </g>
      </>
    )),
  },
  15: {
    // Fundición: la pieza entra en su molde, o llega una con otra forma y no cabe.
    name: 'mold',
    as: 'tiles',
    item: draw('90 90', ({ i }) => (
      <>
        <path className="block" d="M10 36h70v50H10z" />
        <path className="hollow" d={SHAPES[i % 3]} />
        <path className="right" d={SHAPES[i % 3]} />
        <path className="wrong" d={SHAPES[(i + 1) % 3]} />
        <path className="clamp" d="M4 82h82v6H4z" />
      </>
    )),
  },
  16: {
    // Torre de pantallas: el panel dibuja su gráfica, o se queda con estática y una grieta.
    name: 'panel',
    as: 'tiles',
    item: draw('100 86', () => (
      <>
        <path className="stand" d="M44 66h12v10H44zM30 76h40v5H30z" />
        <path className="case" d="M4 4h92v62H4z" />
        <path className="glass" d="M10 10h80v50H10z" />
        <g className="chart">
          <path className="bars" d="M18 54V40h10v14zM34 54V32h10v22zM50 54V36h10v18zM66 54V22h10v32z" />
          <path className="line" d="M20 32l18-9 18 5 20-14" />
        </g>
        <path className="noise" d="M14 18h30M52 18h34M14 27h12M34 27h44M14 36h50M72 36h12M14 45h22M44 45h40M14 54h60" />
        <path className="crack" d="M62 10l-9 15 11 7-14 13 7 15M53 25l-14 3" />
      </>
    )),
  },
  17: {
    // Red eléctrica: la onda llega de un nodo al otro, o la línea se corta.
    name: 'wave',
    as: 'rows',
    item: draw('240 40', () => (
      <>
        <path className="quiet" d="M14 20h212" />
        <path className="pulse" d="M14 20q13-34 26.5 0t26.5 0 26.5 0 26.5 0 26.5 0 26.5 0 26.5 0 26.5 0" />
        <g className="cut">
          <path d="M14 20h84M142 20h84" />
          {cross(120, 20, 8)}
        </g>
        <circle className="node" cx="12" cy="20" r="9" />
        <circle className="node far" cx="228" cy="20" r="9" />
      </>
    )),
  },
  18: {
    // Inspectoras: cada hoja recibe su sello. Aprobada, o de vuelta con una cruz.
    name: 'seal',
    as: 'tiles',
    item: draw('84 96', () => (
      <>
        <path className="sheet" d="M8 6h52l16 16v68H8z" />
        <path className="corner" d="M60 6v16h16z" />
        <path className="text" d="M18 24h32M18 34h46M18 44h40M18 54h22" />
        <g className="stamp">
          <circle cx="56" cy="68" r="18" />
          <path className="tick" d="M47 68l7 8 12-15" />
          {cross(56, 68, 8)}
        </g>
      </>
    )),
  },
  19: {
    // Gabinete de servidores: ventilador, luces y carga; o humo y un aviso.
    name: 'rack',
    as: 'rows',
    item: draw('200 40', () => (
      <>
        <path className="unit" d="M2 3h196v34H2z" />
        <g className="fan">
          <circle cx="24" cy="20" r="12" />
          <path d="M24 20l0-11M24 20l9.5 5.5M24 20l-9.5 5.5" />
        </g>
        <path className="vent" d="M46 12h60M46 20h60M46 28h60" />
        {[0, 1, 2, 3, 4].map((n) => (
          <path key={n} className="load" d={`M${118 + n * 9} ${27 - n * 3}h6v${4 + n * 3}h-6z`} />
        ))}
        <circle className="led" cx="176" cy="14" r="4" />
        <circle className="led" cx="188" cy="14" r="4" />
        <g className="warn">
          <path d="M138 8l15 25h-30z" />
          <path className="bang" d="M138 16v8M138 28v1" />
        </g>
        <path className="smoke" d="M60 4c-6-7 6-9 0-17M78 4c-6-7 6-9 0-17" />
      </>
    )),
  },
  20: {
    // El centro: anillos que deben alinear su abertura para que salga la luz.
    name: 'core',
    as: 'tiles',
    item: draw('100 100', () => (
      <>
        <path className="beam" d="M44 0h12v46H44z" />
        {[42, 31, 20].map((r, n) => (
          <circle key={r} className={`ring r${n}`} cx="50" cy="52" r={r} pathLength="100" />
        ))}
        <circle className="heart" cx="50" cy="52" r="9" />
      </>
    )),
  },
};
