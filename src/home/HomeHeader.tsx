import tiaSprite from '../assets/nullcity-tia-idle.png';
import type { Party } from '../game/sessionTypes';
import type { Place } from './HomeScene';
import { PLACES, PLACE_TEXT } from './placeText';

type Props = {
  party: Party;
  place: Place;
  coins: number;
  tiaTalk: boolean;
  setTiaTalk: (change: boolean | ((open: boolean) => boolean)) => void;
  setSocial: (text: string) => void;
  signal: (action: string) => void;
  onOpenVault?: () => void;
  vaultDone: boolean;
  musicOn: boolean;
  onMusic?: () => void;
  onLeave: () => void;
};
/** Título, invitación, lugares y lo que se puede hacer en cada uno. */
export function HomeHeader({
  party,
  place,
  coins,
  tiaTalk,
  setTiaTalk,
  setSocial,
  signal,
  onOpenVault,
  vaultDone,
  musicOn,
  onMusic,
  onLeave,
}: Props) {
  return (
    <header className="apartment-head">
      <div>
        <small>// HOGAR COMPARTIDO · SALA {party.room}</small>
        <h2 id="apartment-title" data-testid="apartment-title">
          {PLACE_TEXT[place].title}
        </h2>
        <p>Su hogar persiste entre misiones. La decoración es compartida; las monedas son personales.</p>
        <div className="apartment-invite">
          <small data-testid="apartment-room-code">{party.room}</small>
          <code data-testid="apartment-invite-token">{party.inviteToken}</code>
          <button
            data-testid="copy-invite"
            onClick={() => navigator.clipboard?.writeText(`${party.room} ${party.inviteToken}`)}
          >
            COPIAR INVITACIÓN
          </button>
        </div>
        <nav className="apartment-places" aria-label="Espacios sociales">
          {PLACES.map((p) => (
            <button key={p} data-testid={`place-${p}`} aria-pressed={place === p} onClick={() => signal(`go-${p}`)}>
              {PLACE_TEXT[p].nav}
            </button>
          ))}
        </nav>
        {place === 'cafe' && (
          <button
            className="apartment-npc-action"
            data-testid="talk-to-tia"
            onClick={() => {
              setTiaTalk((v) => !v);
              setSocial(
                'Tía Pixel les deja dos tazas y baja la música. “No todo tiene que convertirse en una misión; a veces basta con sentarse juntos.”',
              );
            }}
          >
            E · HABLAR CON TÍA PIXEL
          </button>
        )}
        {place === 'roof' && (
          <button className="apartment-npc-action" data-testid="roof-rest" onClick={() => signal('sit')}>
            SENTARSE JUNTOS A MIRAR LA LLUVIA
          </button>
        )}
        {place === 'balcony' && (
          <button
            className="apartment-npc-action"
            data-testid="balcony-tea"
            onClick={() => {
              signal('sit');
              setSocial('Se acomodan con una taza caliente mientras la lluvia baja el ritmo de la ciudad.');
            }}
          >
            COMPARTIR UN TÉ EN SILENCIO
          </button>
        )}
        {place === 'cafe' && !tiaTalk && (
          <button
            className="apartment-talk"
            data-testid="talk-tia"
            style={{
              position: 'fixed',
              left: '50%',
              bottom: 64,
              transform: 'translateX(-50%)',
              zIndex: 59,
              background: '#68ded4',
              color: '#111',
              border: 0,
              padding: '10px 14px',
              font: '12px monospace',
              cursor: 'pointer',
            }}
            onClick={() => setTiaTalk(true)}
          >
            HABLAR CON TÍA PIXEL · E
          </button>
        )}
        {tiaTalk && place === 'cafe' && (
          <div
            className="apartment-dialogue tia-dialogue"
            data-testid="tia-dialogue"
            style={{ position: 'fixed', right: 16, bottom: 96, zIndex: 59, width: 'min(440px,calc(100vw - 2rem))' }}
          >
            <img src={tiaSprite} alt="Tía Pixel, barista del Café Lúmen" />
            <div>
              <small>TÍA PIXEL · CAFÉ LÚMEN</small>
              <p>“No todo tiene que convertirse en una misión. A veces basta con sentarse juntos.”</p>
            </div>
            {onOpenVault && (
              <button
                data-testid="open-vault"
                onClick={() => {
                  setTiaTalk(false);
                  onOpenVault();
                }}
              >
                {vaultDone ? 'REVISAR EL INVENTARIO OTRA VEZ' : 'AYUDAR CON EL INVENTARIO'}
              </button>
            )}
            <button onClick={() => setTiaTalk(false)}>SEGUIR PASEANDO</button>
          </div>
        )}
      </div>
      <div className="apartment-head-actions">
        <span data-testid="apartment-wallet">◈ {coins} monedas</span>
        <button onClick={onMusic} data-testid="apartment-music">
          {musicOn ? 'MÚSICA · ON' : 'MÚSICA AMBIENTAL'}
        </button>
        <button onClick={onLeave} data-testid="leave-apartment">
          VOLVER A LA CIUDAD
        </button>
      </div>
    </header>
  );
}
