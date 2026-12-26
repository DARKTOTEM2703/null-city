import { useEffect, useRef, useState } from 'react';
import { SECURITY_ROUTE } from './route';
import './route.css';

type Props = { sqlDone: boolean; /** Paradas terminadas. */ done: string[]; onStop: (id: string) => void; onDuo: () => void; finaleSeen: boolean; onFinale: () => void; peerConnected: boolean; onCafe: () => void; onStreet: () => void; onNotebook: () => void; onClose: () => void };
const lower = (name: string) => name[0].toLowerCase() + name.slice(1);
/** «Misión»: qué puedo hacer ahora y qué sigue. */
export function RouteMap({ sqlDone, done, peerConnected, onStop, onDuo, finaleSeen, onFinale, onCafe, onStreet, onNotebook, onClose }: Props) {
  const playable = SECURITY_ROUTE.stops.filter((s) => s.ready);
  const next = playable.find((s) => !done.includes(s.id)), over = sqlDone && !next;
  const [stop, setStop] = useState(next ?? playable[0]);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="desk-shade" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="route-map" role="dialog" aria-modal="true" aria-label="Tu ruta" data-testid="route-map">
        <header><h2>Tu ruta</h2><button onClick={onClose}>Cerrar</button></header>
        <div className="route-now">
          <div>
            <h3>{!sqlDone ? 'Ahora: preguntarle a los datos' : next ? `Ahora: ${lower(next.name)}` : finaleSeen ? 'Terminaste la historia' : 'Falta escuchar el final'}</h3>
            <p>{sqlDone ? next?.now ?? (finaleSeen ? 'La ciudad recuperó sus nombres. Puedes repetir cualquier parada o jugar en pareja.' : 'Encontraste a quien usó tu nombre. Falta oír qué tiene que decir.') : 'Tía Pixel necesita saber qué se agotó. Primero te enseña un ejemplo, luego lo completas y al final lo escribes tú.'}</p>
          </div>
          {sqlDone && <button ref={first} className="route-go" data-testid="route-session" onClick={() => (next ? onStop(next.id) : onFinale())}>{next ? 'Ir a casa' : finaleSeen ? 'Ver el final otra vez' : 'Ver el final'}</button>}
          <button ref={sqlDone ? undefined : first} className={sqlDone ? undefined : 'route-go'} data-testid="route-cafe" onClick={onCafe}>{sqlDone ? 'Repetir el café' : 'Ir al café'}</button>
          <button data-testid="route-notebook" onClick={onNotebook}>Abrir bitácora</button>
        </div>
        <h3>{SECURITY_ROUTE.title}</h3>
        <p>{over ? 'Seis puertas que ya sabes cerrar. Elige una para repasarla.' : SECURITY_ROUTE.why}</p>
        <ol className="route-stops">
          {SECURITY_ROUTE.stops.map((s) => <li key={s.id}><button aria-pressed={s === stop} data-testid={`route-${s.id}`} onClick={() => setStop(s)}><i className={s.ready ? 'ready' : undefined} aria-hidden="true" />{s.name}{done.includes(s.id) && <small>Terminada</small>}</button></li>)}
        </ol>
        <div className="route-detail" aria-live="polite" data-testid="route-detail">
          <strong>{stop.clue}</strong>
          <p>{stop.learn}</p>
          <small>En el trabajo lo verás como «{stop.owasp}» (lista OWASP).</small>
          {!stop.ready ? <p><b>Todavía no se puede jugar.</b></p> : (!sqlDone || stop !== next) && <p><b>Se juega en tu casa.</b> {done.includes(stop.id) ? '' : !sqlDone ? 'Conviene pasar antes por el café. ' : `Conviene terminar antes ${lower(next!.name)}. `}<button data-testid="route-play" onClick={() => onStop(stop.id)}>{done.includes(stop.id) ? 'Repetirla' : 'Jugarla ya'}</button></p>}
        </div>
        <footer className="route-duo"><span><b>Ronda de puertas.</b> {peerConnected ? 'Una persona tiene la pista y la otra ve las puertas. Hablen.' : 'Se juega entre dos. Si estás a solas, Bit te acompaña.'}</span><button data-testid="route-duo" onClick={onDuo}>{peerConnected ? 'Invitar a mi pareja' : 'Jugar con Bit'}</button></footer>
        <footer><span>En pareja también pueden reparar la calle con Nova.</span><button data-testid="route-street" onClick={onStreet}>Reparar la calle</button></footer>
      </section>
    </div>
  );
}
