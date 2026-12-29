import { useState } from 'react';
import type { Home, HomePatch } from './useHomeState';

type RestProps = {
  photoKey: string;
  peerConnected: boolean;
  social: string;
  hugInvite: boolean;
  setHugInvite: (open: boolean) => void;
  signal: (action: string) => void;
  shoot: () => string | undefined;
  startStudy: (pair: boolean) => void;
};
/** Descansar juntos: nada de aquí afecta el progreso, y el abrazo siempre se pregunta. */
export function RestCard({
  photoKey,
  peerConnected,
  social,
  hugInvite,
  setHugInvite,
  signal,
  shoot,
  startStudy,
}: RestProps) {
  const [photo, setPhoto] = useState('');
  const takePhoto = () => {
    const image = shoot();
    if (!image) return;
    setPhoto(image);
    localStorage.setItem(photoKey, image);
  };
  return (
    <section className="apartment-card">
      <small>// INTERACCIONES</small>
      <h3>Descansen juntos</h3>
      <div className="apartment-actions">
        <button data-testid="sit-together" onClick={() => signal('sit')}>
          Sentarse juntos
        </button>
        <button data-testid="hug-together" onClick={() => signal('hug-request')}>
          Invitar a un abrazo
        </button>
        {hugInvite && (
          <div className="hug-consent" role="group" aria-label="Invitación de abrazo">
            <span>¿Te gustaría un abrazo?</span>
            <button
              data-testid="hug-accept"
              onClick={() => {
                setHugInvite(false);
                signal('hug-accept');
              }}
            >
              Sí, aceptar
            </button>
            <button
              data-testid="hug-decline"
              onClick={() => {
                setHugInvite(false);
                signal('hug-decline');
              }}
            >
              Ahora no
            </button>
          </div>
        )}
        <button data-testid="dance-together" onClick={() => signal('dance')}>
          Bailar
        </button>
        <button data-testid="home-photo" onClick={takePhoto}>
          Tomar foto
        </button>
      </div>
      <p data-testid="apartment-social-status">
        {social || (peerConnected ? 'Tu pareja está en casa.' : 'Tu pareja todavía no llegó.')}
      </p>
      {photo && <img className="apartment-photo" src={photo} alt="Foto guardada del apartamento" />}
      <div className="apartment-actions study-actions">
        <button data-testid="computer-individual" onClick={() => startStudy(false)}>
          Usar computadora · individual
        </button>
        <button
          data-testid="computer-pair"
          onClick={() => {
            signal('study-pair');
            startStudy(true);
          }}
        >
          Estudiar juntos
        </button>
      </div>
    </section>
  );
}

const STYLES: { label: string; field: keyof HomePatch; options: { id: string; name: string; locked?: boolean }[] }[] = [
  {
    label: 'Luz',
    field: 'lightingId',
    options: [
      { id: 'lamp-warm', name: 'Cálida' },
      { id: 'lamp-cyan', name: 'Cian', locked: true },
    ],
  },
  {
    label: 'Sofá',
    field: 'furnitureId',
    options: [
      { id: 'sofa-basic', name: 'Clásico' },
      { id: 'sofa-neon', name: 'Neón', locked: true },
    ],
  },
  {
    label: 'Mascota bot',
    field: 'petStyle',
    options: [
      { id: 'bot-cyan', name: 'Cian' },
      { id: 'bot-rose', name: 'Rosa', locked: true },
    ],
  },
];
export function StyleCard({ home: { state, busy, error, update, purchase } }: { home: Home }) {
  return (
    <section className="apartment-card">
      <small>// PERSONALIZACIÓN COMPARTIDA</small>
      <h3>Decoren su hogar</h3>
      {STYLES.map(({ label, field, options }) => (
        <div className="apartment-style-row" key={field}>
          <span>{label}</span>
          {options.map(({ id, name, locked }) => (
            <button
              key={id}
              disabled={busy || !state || (locked && !state.unlocks.includes(id))}
              aria-pressed={state?.[field] === id}
              onClick={() => void update({ [field]: id })}
            >
              {name}
            </button>
          ))}
        </div>
      ))}
      <div className="apartment-shop">
        <strong>Desbloqueos por juego cooperativo</strong>
        {state?.catalog.map((item) => (
          <button
            key={item.id}
            disabled={busy || !state || state.unlocks.includes(item.id) || state.coins < item.cost}
            onClick={() => void purchase(item.id)}
          >
            {state?.unlocks.includes(item.id) ? '✓ ' : ''}
            {item.name} · {item.cost} ◈
          </button>
        ))}
      </div>
      {error && (
        <p className="apartment-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function MemoryCard({ peerConnected }: { peerConnected: boolean }) {
  return (
    <section className="apartment-card apartment-cozy">
      <small>// RECUERDOS</small>
      <h3>Estantería de la ciudad</h3>
      <p>
        La repisa y los marcos recuerdan la primera misión cooperativa. Los objetos que desbloqueen quedarán disponibles
        para las dos personas de esta sala.
      </p>
      <span className="apartment-presence" data-testid="apartment-peer">
        {peerConnected ? '● Tu pareja está en casa' : '○ Esperando a tu pareja'}
      </span>
    </section>
  );
}
