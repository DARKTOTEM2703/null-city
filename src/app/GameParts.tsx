// Piezas de la partida que solo muestran algo y avisan lo que se tocó.
import { useRef, useState } from 'react';
import coupleSprites from '../assets/nullcity-couple-sprites.webp';
import { sendWorldAction, type LinkStatus, type Party } from '../game/sessionTypes';
import { togetherActions } from '../game/together';
import type { Where } from '../story/chapter1';
import { STREET } from '../story/finale';
import { invitationLink } from './session';
import type { Panels } from './usePanels';

export function CinematicIntro({ onClose }: { onClose: () => void }) {
  return (
    <div className="cinematic-shade">
      <section
        className="cinematic-intro"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cinematic-title"
        data-testid="cinematic-intro"
      >
        <div className="cinematic-kicker">NULL//CITY · 02:17 AM · SECUENCIA DE ARRANQUE</div>
        <div className="cinematic-couple">
          <span
            className="intro-sprite man"
            style={{ backgroundImage: `url(${coupleSprites})` }}
            aria-label="Protagonista gótico"
          />
          <span
            className="intro-sprite woman"
            style={{ backgroundImage: `url(${coupleSprites})` }}
            aria-label="Protagonista cyberpunk"
          />
          <span className="cinematic-heart" aria-hidden="true">
            ✦
          </span>
        </div>
        <h1 id="cinematic-title">
          La noche en que la ciudad <em>olvidó su nombre.</em>
        </h1>
        <p>
          La electricidad murió a las 02:17. Ustedes dos, pareja y equipo desde antes del apagón, despiertan en un
          apartamento sin luz. Una señal insiste en la radio.
        </p>
        <blockquote>
          “No fue una tormenta. Alguien borró la memoria de NULL//CITY. Y la señal sigue aquí.”
          <span>— Nova, técnica de guardia</span>
        </blockquote>
        <div className="cinematic-english">
          <b>THE CITY IS STILL LISTENING.</b>
          <span>La ciudad todavía está escuchando.</span>
        </div>
        <button data-testid="intro-continue" onClick={onClose}>
          DESPERTAR JUNTOS <span>→</span>
        </button>
        <small>Exploren a su ritmo. Las actividades afectivas son opcionales.</small>
      </section>
    </div>
  );
}

const STATUS: Record<LinkStatus, string> = {
  connected: 'CONECTADO',
  reconnecting: 'RECONECTANDO',
  disconnected: 'DESCONECTADO',
  connecting: 'CONECTANDO',
};
type HudProps = { status: LinkStatus; peer: boolean; room: string; finaleSeen: boolean; panels: Panels };
export function Hud({ status, peer, room, finaleSeen, panels }: HudProps) {
  return (
    <div className="rpg-hud">
      <a className="brand hud-brand" href="#mundo">
        <span className="brand-icon">
          N<span>_</span>
        </span>
        <span>
          NULL<span className="accent">//</span>CITY
          <small>{finaleSeen ? STREET.toUpperCase() : 'LA NOCHE SIN NOMBRES'}</small>
        </span>
      </a>
      <div className="hud-status">
        <span className={`connection ${status}`} title={status}>
          <i />
          {STATUS[status]}
        </span>
        <span className={`peer-indicator ${peer ? 'online' : ''}`} data-testid="peer-status">
          <i />
          {peer ? 'PAREJA EN LÍNEA' : 'PAREJA AUSENTE'}
        </span>
        <button
          className={`hud-room ${peer ? '' : 'hud-invite-now'}`}
          data-testid="room-code"
          onClick={() => panels.open('invite')}
        >
          {peer ? `SALA ${room} · INVITAR` : 'INVITAR A MI PAREJA'}
        </button>
      </div>
      <nav className="quickbar" aria-label="Accesos del juego">
        <button aria-label="Diario de misiones" data-testid="quest-journal" onClick={panels.toggleMission}>
          ☷<span>MISIÓN</span>
        </button>
        <button aria-label="Actividades sociales" data-testid="open-social" onClick={() => panels.toggle('social')}>
          ♡<span>JUNTOS</span>
        </button>
        <button aria-label="Configuración" data-testid="open-settings" onClick={() => panels.open('settings')}>
          ⚙<span>AJUSTES</span>
        </button>
        <button aria-label="Pausa" data-testid="pause-game" onClick={() => panels.toggle('pause')}>
          Ⅱ<span>{panels.has('pause') ? 'VOLVER' : 'PAUSA'}</span>
        </button>
      </nav>
    </div>
  );
}

export function InvitePanel({ party, onClose }: { party: Party; onClose: () => void }) {
  const text = useRef<HTMLTextAreaElement>(null),
    [message, setMessage] = useState(''),
    link = invitationLink(party);
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(link);
      setMessage(
        '¡Enlace copiado! Al abrirlo, tu pareja elige personaje y entra; si es cuenta nueva, la invitación autoriza su registro.',
      );
    } catch {
      text.current?.focus();
      text.current?.select();
      setMessage('No se pudo copiar automáticamente. El enlace quedó seleccionado; usa Ctrl+C.');
    }
  };
  return (
    <div className="game-overlay invite-overlay" role="dialog" aria-modal="true" aria-label="Invitación privada">
      <button className="overlay-close" onClick={() => onClose()}>
        ×
      </button>
      <small>INVITACIÓN PRIVADA · PLAZA 1 DE 2</small>
      <h2>Invita a tu pareja</h2>
      <p>Envíale el texto completo. En su pantalla “Unirse a una partida”, lo pega en “Invitación completa”.</p>
      <div className="invite-room-details">
        <span>
          SALA <b data-testid="city-room-code">{party.room}</b>
          <b className="invite-token-accessible" data-testid="invite-token">
            {party.inviteToken}
          </b>
        </span>
      </div>
      <label className="invite-copy-field">
        LINK PARA QUE ENTRE TU PAREJA
        <textarea
          ref={text}
          data-testid="invite-share-text"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      <button data-testid="copy-party-invite" onClick={() => void copy()}>
        {message.startsWith('¡') ? 'LINK COPIADO ✓' : 'COPIAR LINK PARA INVITAR'}
      </button>
      {message && (
        <p className="invite-copy-status" role="status">
          {message}
        </p>
      )}
      <p className="invite-howto">
        Al abrir el link se carga la invitación. Si la cuenta es nueva, el link autoriza su registro para la plaza
        libre. No compartas tu código de recuperación.
      </p>
      <button className="invite-done" onClick={() => onClose()}>
        LISTO · VOLVER AL JUEGO
      </button>
    </div>
  );
}

const PLACES: [Where, string][] = [
  ['home', 'Ir al apartamento'],
  ['cafe', 'Café Lúmen'],
  ['roof', 'Azotea'],
];
type SocialMenuProps = {
  here: Where;
  peer: boolean;
  onTravel: (place: Where) => void;
  onStudy: () => void;
  onClose: () => void;
};
export function SocialMenu({ here, peer, onTravel, onStudy, onClose }: SocialMenuProps) {
  return (
    <div className="social-shade" role="presentation">
      <section className="social-menu" role="dialog" aria-label="Actividades sociales">
        <header>
          <div>
            <small>ACTIVIDADES OPCIONALES · SIN EFECTO ACADÉMICO</small>
            <h2>Un rato juntos</h2>
          </div>
          <button onClick={() => onClose()}>CERRAR ×</button>
        </header>
        <div>
          {PLACES.map(([place, name]) => (
            <button
              key={place}
              onClick={() => {
                onTravel(place);
                onClose();
              }}
            >
              {name}
            </button>
          ))}
          {togetherActions(here, peer).map(({ action, name }) => (
            <button
              key={action}
              onClick={() => {
                sendWorldAction(action);
                if (action === 'study-pair') onStudy();
                onClose();
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {here === 'city' && (
          <p>Para sentarse, bailar o estudiar juntos, vayan al apartamento, al café o a la azotea.</p>
        )}
        {!peer && <p>El abrazo aparece cuando tu pareja esté conectada.</p>}
        <p>Las invitaciones afectivas son opcionales y requieren acuerdo. Puedes cerrar este menú cuando quieras.</p>
      </section>
    </div>
  );
}
