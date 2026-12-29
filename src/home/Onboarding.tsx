import { useCallback, useEffect, useState, type RefObject } from 'react';

type Step = 'move' | 'computer' | 'done';
/** Primeros pasos en casa y qué hay cerca. La escena deja ambas cosas en la página; aquí solo se leen. */
export function useOnboarding(playerId: string, mount: RefObject<HTMLDivElement | null>) {
  const key = `nullcity-apartment-first-steps-v1:${playerId}`;
  const [nearby, setNearby] = useState(''),
    [step, setStep] = useState<Step>(() => (localStorage.getItem(key) === 'done' ? 'done' : 'move'));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNearby(mount.current?.dataset.homeNearbyTarget || '');
      if (mount.current?.dataset.homeMoved === 'true')
        setStep((current) => {
          if (current !== 'move') return current;
          localStorage.setItem(key, 'computer');
          return 'computer';
        });
    }, 160);
    return () => clearInterval(timer);
  }, [key, mount]);
  const finish = useCallback(() => {
    localStorage.setItem(key, 'done');
    setStep('done');
  }, [key]);
  return { nearby, step, finish };
}

export function ControlsHint() {
  return (
    <div className="apartment-controls-hint" aria-label="Controles del apartamento">
      <span>
        <kbd>W</kbd>
        <kbd>A</kbd>
        <kbd>S</kbd>
        <kbd>D</kbd> / <kbd>← ↑ ↓ →</kbd> CAMINAR
      </span>
      <span>
        <kbd>E</kbd> INTERACTUAR CERCA
      </span>
    </div>
  );
}
type Props = { step: Step; nearby: string; peerConnected: boolean; onHide: () => void };
export function Onboarding({ step, nearby, peerConnected, onHide }: Props) {
  const touch = matchMedia('(pointer:coarse)').matches,
    text =
      step === 'move'
        ? `${touch ? 'Muévete con el control de la izquierda.' : 'Muévete con WASD o las flechas.'} ${peerConnected ? 'Tu pareja está aquí; pueden explorar a su ritmo.' : 'Tu pareja puede llegar cuando quiera.'}`
        : nearby
          ? 'Estás junto a una computadora. Pulsa E o toca «Usar equipo».'
          : 'Acércate a una de las pantallas del escritorio. Cuando la marques, pulsa E o toca «Usar equipo».';
  return (
    <aside className="apartment-onboarding" data-testid="apartment-onboarding" aria-live="polite">
      <small>{step === 'move' ? 'PRIMER PASO · EXPLORAR' : 'SIGUIENTE · INTERACTUAR'}</small>
      <p>{text}</p>
      <button type="button" onClick={onHide}>
        OCULTAR GUÍA
      </button>
    </aside>
  );
}
