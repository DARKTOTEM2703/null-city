import { useCallback, useEffect, useRef, useState } from 'react';
import novaPortrait from '../assets/nova-technician.webp';
import petSheet from '../assets/nullcity-pet.png';
import tiaPortrait from '../assets/tia-pixel.webp';
import { isEditableTarget } from '../game/keyboardGuard';
import type { Guide, Line, Speaker } from './chapter1';
import './story.css';

const NAMES: Record<Speaker, string> = { narrador: '', tu: 'Tú', bit: 'Bit', nova: 'Nova', tia: 'Tía Pixel' };
const PORTRAITS: Partial<Record<Speaker, string>> = { nova: novaPortrait, tia: tiaPortrait };

/** Diálogo a pantalla: una línea a la vez. E, Espacio, Enter o clic completan el texto y luego avanzan. */
export function StoryDialogue({ lines, playerName, onDone }: { lines: Line[]; playerName: string; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const line = lines[index];
  const text = line.text.replace('{nombre}', playerName);
  const complete = shown >= text.length;
  const box = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text.length);
      return;
    }
    setShown(0);
    const timer = window.setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), 22);
    return () => clearInterval(timer);
  }, [text, index]);

  const advance = useCallback(() => {
    if (!complete) setShown(text.length);
    else if (index + 1 < lines.length) setIndex(index + 1);
    else onDone();
  }, [complete, index, lines.length, onDone, text.length]);

  useEffect(() => {
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return; // nunca quitarle letras a quien está escribiendo
      if (e.repeat || ![' ', 'Enter', 'e', 'E'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      advance();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [advance]);

  return (
    <div className="story-dialogue" role="dialog" aria-modal="true" aria-label="Conversación" data-testid="story-dialogue" onClick={advance}>
      <div className={`story-line ${line.who}`}>
        {line.who === 'bit' && <span className="story-portrait bit" style={{ backgroundImage: `url(${petSheet})` }} aria-hidden="true" />}
        {PORTRAITS[line.who] && <img className="story-portrait" src={PORTRAITS[line.who]} alt="" />}
        <div className="story-text">
          {NAMES[line.who] && <b>{NAMES[line.who]}</b>}
          <p><span aria-hidden="true">{text.slice(0, shown)}</span><span className="story-sr" aria-live="polite">{text}</span></p>
        </div>
        <button ref={box} type="button" className="story-next" data-testid="story-next" onClick={(e) => { e.stopPropagation(); advance(); }}>
          {complete ? (index + 1 < lines.length ? 'Seguir' : 'Listo') : 'Completar'} <kbd>E</kbd>
        </button>
      </div>
    </div>
  );
}

export function StoryObjective({ guide }: { guide: Guide }) {
  return (
    <aside className="story-objective" data-testid="story-objective" data-target={guide.target} aria-live="polite">
      <span aria-hidden="true">▼</span>
      <div><strong>{guide.objective}</strong><small>{guide.hint}</small></div>
    </aside>
  );
}

export function ChapterEnd({ peerConnected, onInvite, onContinue, onRoute }: { peerConnected: boolean; onRoute: () => void; onInvite: () => void; onContinue: () => void }) {
  return (
    <div className="story-end" role="dialog" aria-modal="true" aria-label="Fin del capítulo 1" data-testid="story-end">
      <section>
        <small>FIN DEL CAPÍTULO 1</small>
        <h1>La noche sin nombres</h1>
        <p>El café volvió a encenderse y alguien usó tu nombre para borrar la ciudad.</p>
        <p>Lo lograste haciendo preguntas de verdad a una base de datos: elegiste columnas, filtraste filas y ordenaste el resultado.</p>
        <p className="story-end-next">Lo que sigue es ciberseguridad: descubrir quién usó tu nombre. Todavía no se puede jugar, pero ya puedes ver el camino.</p>
        <div>
          <button className="story-primary" data-testid="story-finish" onClick={onContinue}>Explorar la ciudad</button>
          <button data-testid="story-route" onClick={onRoute}>Ver mi ruta</button>
          {!peerConnected && <button onClick={onInvite}>Invitar a mi pareja</button>}
        </div>
      </section>
    </div>
  );
}
