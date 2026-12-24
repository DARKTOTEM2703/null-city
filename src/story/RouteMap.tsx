import { useEffect, useRef, useState } from 'react';
import { SECURITY_ROUTE } from './route';
import './route.css';

type Props = { sqlDone: boolean; onCafe: () => void; onStreet: () => void; onNotebook: () => void; onClose: () => void };
/** «Misión»: qué puedo hacer ahora y qué sigue. */
export function RouteMap({ sqlDone, onCafe, onStreet, onNotebook, onClose }: Props) {
  const [stop, setStop] = useState(SECURITY_ROUTE.stops[0]);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="desk-shade" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="route-map" role="dialog" aria-modal="true" aria-label="Tu ruta" data-testid="route-map">
        <header><h2>Tu ruta</h2><button onClick={onClose}>Cerrar</button></header>
        <div className="route-now">
          <div>
            <h3>{sqlDone ? 'Preguntarle a los datos: terminada' : 'Ahora: preguntarle a los datos'}</h3>
            <p>{sqlDone ? 'Puedes repetirla con Tía Pixel. Lo que aprendiste está en tu bitácora.' : 'Tía Pixel necesita saber qué se agotó. Primero te enseña un ejemplo, luego lo completas y al final lo escribes tú.'}</p>
          </div>
          <button ref={first} className="route-go" data-testid="route-cafe" onClick={onCafe}>{sqlDone ? 'Repetir en el café' : 'Ir al café'}</button>
          <button data-testid="route-notebook" onClick={onNotebook}>Abrir bitácora</button>
        </div>
        <h3>Después: {SECURITY_ROUTE.title}</h3>
        <p>{SECURITY_ROUTE.why} <b>Todavía no se puede jugar;</b> este es el camino.</p>
        <ol className="route-stops">
          {SECURITY_ROUTE.stops.map((s) => <li key={s.id}><button aria-pressed={s === stop} data-testid={`route-${s.id}`} onClick={() => setStop(s)}><i aria-hidden="true" />{s.name}</button></li>)}
        </ol>
        <div className="route-detail" aria-live="polite" data-testid="route-detail">
          <strong>{stop.clue}</strong>
          <p>{stop.learn}</p>
          <small>En el trabajo lo verás como «{stop.owasp}» (lista OWASP).</small>
        </div>
        <footer><span>En pareja también pueden reparar la calle con Nova.</span><button data-testid="route-street" onClick={onStreet}>Reparar la calle</button></footer>
      </section>
    </div>
  );
}
