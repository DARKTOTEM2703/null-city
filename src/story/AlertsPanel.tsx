import { useEffect, useMemo, useRef, useState } from 'react';
import eco from '../assets/nullcity-eco.png';
import { playCue } from '../game/soundtrack';
import { ROUND, makeRound } from './alerts';
import '../game/panels.css';

const fresh = () => Math.floor(Math.random() * 1e6);
/** Después del final: Eco pide ayuda para no volver a avisar de todo. */
export function AlertsPanel({ onSuccess, onClose }: { onSuccess: () => void; onClose: () => void }) {
  const [seed, setSeed] = useState(fresh),
    [index, setIndex] = useState(0),
    [picks, setPicks] = useState<boolean[]>([]);
  const round = useMemo(() => makeRound(seed), [seed]),
    alert = round[index],
    answered = picks.length > index,
    right = answered && picks[index] === alert?.wake;
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), [index, answered, seed]);
  const pick = (wake: boolean) => {
    setPicks([...picks, wake]);
    if (wake === alert.wake) onSuccess();
    else playCue('tick');
  };
  const review = round.filter((a, i) => picks[i] !== a.wake);
  return (
    <div
      className="desk-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="game-panel alerts-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Avisos de Eco"
        data-testid="alerts"
      >
        <header>
          <h2>Avisos de Eco</h2>
          <button onClick={onClose}>Cerrar</button>
        </header>
        <div className="alerts-eco">
          <span
            className={answered && !right ? 'worried' : undefined}
            style={{ backgroundImage: `url(${eco})` }}
            aria-hidden="true"
          />
          {alert ? (
            <div>
              <p>
                {index
                  ? `Aviso ${index + 1} de ${ROUND}.`
                  : 'Prometí no volver a gritar por todo. ¿Este merece despertar a Nova?'}
              </p>
              <blockquote data-testid="alert-text">
                <b>{alert.at}</b> {alert.text}
              </blockquote>
            </div>
          ) : (
            <div>
              <p>
                {review.length
                  ? 'Me quedo con estos para pensarlos otra vez:'
                  : 'Así sí se puede dormir en esta ciudad.'}
              </p>
              {review.map((a) => (
                <blockquote key={a.id}>
                  {a.text}
                  <small>{a.wake ? 'Había que avisar.' : 'Podía esperar.'}</small>
                </blockquote>
              ))}
            </div>
          )}
        </div>
        {alert && answered && (
          <p role="status" className={right ? 'alerts-right' : 'alerts-miss'} data-testid="alert-why">
            <b>{right ? 'Pienso igual.' : alert.wake ? 'Yo sí avisaría.' : 'Yo lo dejaría pasar.'}</b> {alert.why}
          </p>
        )}
        <footer>
          {!alert ? (
            <>
              <button
                ref={first}
                className="main"
                data-testid="alerts-again"
                onClick={() => {
                  setSeed(fresh());
                  setIndex(0);
                  setPicks([]);
                }}
              >
                Revisar otros cinco
              </button>
              <button onClick={onClose}>Dejarlo por hoy</button>
            </>
          ) : answered ? (
            <button ref={first} className="main" data-testid="alert-next" onClick={() => setIndex(index + 1)}>
              {index + 1 < ROUND ? 'Siguiente aviso' : 'Terminar'}
            </button>
          ) : (
            <>
              <button ref={first} data-testid="alert-wake" onClick={() => pick(true)}>
                Despertar a Nova
              </button>
              <button data-testid="alert-pass" onClick={() => pick(false)}>
                Solo anotarlo
              </button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}
