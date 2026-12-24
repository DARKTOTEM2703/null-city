import { useEffect, useRef, useState } from 'react';
import { SECURITY_ROUTE } from './route';
import './route.css';

type Props = { sqlDone: boolean; sessionDone: boolean; onSession: () => void; onDuo: () => void; peerConnected: boolean; onCafe: () => void; onStreet: () => void; onNotebook: () => void; onClose: () => void };
/** «Misión»: qué puedo hacer ahora y qué sigue. */
export function RouteMap({ sqlDone, sessionDone, peerConnected, onSession, onDuo, onCafe, onStreet, onNotebook, onClose }: Props) {
  const [stop, setStop] = useState(SECURITY_ROUTE.stops[0]);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="desk-shade" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="route-map" role="dialog" aria-modal="true" aria-label="Tu ruta" data-testid="route-map">
        <header><h2>Tu ruta</h2><button onClick={onClose}>Cerrar</button></header>
        <div className="route-now">
          <div>
            <h3>{!sqlDone ? 'Ahora: preguntarle a los datos' : sessionDone ? 'La sesión abierta: terminada' : 'Ahora: la sesión abierta'}</h3>
            <p>{sqlDone ? (sessionDone ? 'Ya sabes por dónde entró. La siguiente parada todavía no está lista.' : 'Alguien entró con tu nombre. Averigua por dónde y ciérrale la puerta.') : 'Tía Pixel necesita saber qué se agotó. Primero te enseña un ejemplo, luego lo completas y al final lo escribes tú.'}</p>
          </div>
          {sqlDone && <button ref={first} className="route-go" data-testid="route-session" onClick={onSession}>{sessionDone ? 'Repetir en casa' : 'Ir a casa'}</button>}
          <button ref={sqlDone ? undefined : first} className={sqlDone ? undefined : 'route-go'} data-testid="route-cafe" onClick={onCafe}>{sqlDone ? 'Repetir el café' : 'Ir al café'}</button>
          <button data-testid="route-notebook" onClick={onNotebook}>Abrir bitácora</button>
        </div>
        <h3>{SECURITY_ROUTE.title}</h3>
        <p>{SECURITY_ROUTE.why}</p>
        <ol className="route-stops">
          {SECURITY_ROUTE.stops.map((s) => <li key={s.id}><button aria-pressed={s === stop} data-testid={`route-${s.id}`} onClick={() => setStop(s)}><i className={s.ready ? 'ready' : undefined} aria-hidden="true" />{s.name}</button></li>)}
        </ol>
        <div className="route-detail" aria-live="polite" data-testid="route-detail">
          <strong>{stop.clue}</strong>
          <p>{stop.learn}</p>
          <small>En el trabajo lo verás como «{stop.owasp}» (lista OWASP).</small>
          {!stop.ready ? <p><b>Todavía no se puede jugar.</b></p> : !sqlDone && <p><b>Se juega en tu casa.</b> Conviene pasar antes por el café. <button data-testid="route-session-early" onClick={onSession}>Jugarla ya</button></p>}
        </div>
        <footer className="route-duo"><span><b>Ronda de puertas.</b> {peerConnected ? 'Una persona tiene la pista y la otra ve las puertas. Hablen.' : 'Se juega entre dos. Si estás a solas, Bit te acompaña.'}</span><button data-testid="route-duo" onClick={onDuo}>{peerConnected ? 'Invitar a mi pareja' : 'Jugar con Bit'}</button></footer>
        <footer><span>En pareja también pueden reparar la calle con Nova.</span><button data-testid="route-street" onClick={onStreet}>Reparar la calle</button></footer>
      </section>
    </div>
  );
}
