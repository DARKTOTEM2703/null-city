import { useEffect, useRef, useState } from 'react';
import home from '../assets/apartment-background.webp';
import balcony from '../assets/apartment-balcony-night.webp';
import city from '../assets/boot-sequence-street.webp';
import cafe from '../assets/cafe-lumen-interior.webp';
import roof from '../assets/rooftop-night.webp';
import type { Where } from '../story/chapter1';
import { PLACE_NAMES, PLACE_SIZE, pointsOf, toPercent } from './mapPoints';
import './panels.css';

const ART: Record<Where, string> = { city, home, cafe, roof, balcony };
/** La escena visible publica dónde está el personaje. */
function readPosition(here: Where): [number, number] | null {
  const el = document.querySelector<HTMLElement>(here === 'city' ? '.game' : '.apartment-phaser');
  const at = (here === 'city' ? el?.dataset.playerPosition : el?.dataset.homeLocalPosition)?.split(',').map(Number);
  return at?.length === 2 && at.every(Number.isFinite) ? [at[0], at[1]] : null;
}
export function MapPanel({
  here,
  street,
  target,
  objective,
  onClose,
}: {
  here: Where;
  /** Nombre de la calle, cuando ya se sabe. */ street?: string;
  target?: string;
  objective?: string;
  onClose: () => void;
}) {
  const [place, setPlace] = useState(here),
    [at, setAt] = useState(() => readPosition(here)),
    close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    setPlace(here);
    const read = () => setAt(readPosition(here));
    read();
    const timer = window.setInterval(read, 250);
    return () => clearInterval(timer);
  }, [here]);
  const name = (p: Where) => (p === 'city' && street) || PLACE_NAMES[p],
    size = PLACE_SIZE(place),
    me = at && toPercent(here, ...at);
  return (
    <div
      className="desk-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="game-panel map-panel" role="dialog" aria-modal="true" aria-label="Mapa" data-testid="map">
        <header>
          <h2>Mapa</h2>
          <button ref={close} onClick={onClose}>
            Cerrar
          </button>
        </header>
        <p data-testid="map-here">
          Estás en: <b>{name(here)}</b>.{objective ? ` ${objective}.` : ''}
        </p>
        <nav aria-label="Lugares">
          {(Object.keys(ART) as Where[]).map((p) => (
            <button key={p} data-testid={`map-${p}`} aria-pressed={p === place} onClick={() => setPlace(p)}>
              {name(p)}
            </button>
          ))}
        </nav>
        <div className="map-art" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
          <img src={ART[place]} alt={`Dibujo de: ${name(place)}`} />
          {pointsOf(place).map((p) => (
            <span
              key={p.id}
              className={`map-point ${place === here && p.id === target ? 'goal' : ''}`}
              style={{ left: `${p.left}%`, top: `${p.top}%` }}
            >
              {p.name}
            </span>
          ))}
          {place === here && me && (
            <span className="map-me" data-testid="map-player-marker" style={{ left: `${me.left}%`, top: `${me.top}%` }}>
              Tú
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
