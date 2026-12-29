import { useState, type ReactNode } from 'react';
import coupleSprites from '../assets/nullcity-couple-sprites.webp';
import titleBackground from '../assets/nullcity-title-screen.webp';
import type { AvatarChoice } from '../game/sessionTypes';
import type { Account } from './useAccount';

const PEOPLE: { id: AvatarChoice; look: string; who: string; about: string }[] = [
  { id: 'goth', look: 'goth', who: 'ÉL', about: 'Gótico · cabello largo' },
  { id: 'cyberpunk', look: 'cyber', who: 'ELLA', about: 'Cyberpunk · alternativa' },
];
function CharacterSelector({ avatar, onPick }: { avatar: AvatarChoice; onPick: (choice: AvatarChoice) => void }) {
  return (
    <div className="title-character-selector" role="group" aria-label="Selecciona tu protagonista">
      <span>ELIGE TU PROTAGONISTA</span>
      <div>
        {PEOPLE.map(({ id, look, who, about }) => (
          <button
            key={id}
            type="button"
            data-testid={`avatar-${id}`}
            className={avatar === id ? 'selected' : ''}
            aria-pressed={avatar === id}
            onClick={() => onPick(id)}
          >
            <span className={`title-portrait ${look}`} style={{ backgroundImage: `url(${coupleSprites})` }} />
            <strong>{who}</strong>
            <small>{about}</small>
          </button>
        ))}
      </div>
      <p>Ambos son adultos y forman una pareja en esta historia. Sus opciones de juego y aprendizaje son iguales.</p>
    </div>
  );
}
function NameField({ label, account }: { label: string; account: Account }) {
  return (
    <label className="auth-field">
      {label}
      <input
        data-testid="player-name"
        value={account.name}
        maxLength={40}
        onChange={(e) => account.setName(e.target.value)}
        autoComplete="nickname"
      />
    </label>
  );
}

function CreateForm({ account }: { account: Account }) {
  const { session, busy } = account;
  return (
    <>
      <h1>¿Quién despierta esta noche?</h1>
      <p>Puedes jugar a solas e invitar a tu pareja cuando quieras.</p>
      <NameField label="NOMBRE VISIBLE" account={account} />
      <CharacterSelector avatar={account.avatar} onPick={account.setAvatar} />
      {!session && (
        <label className="auth-field">
          CÓDIGO PERSONAL DE ALFA
          <input
            data-testid="signup-code"
            type="password"
            autoComplete="off"
            value={account.signupCode}
            onChange={(e) => account.setSignupCode(e.target.value)}
            placeholder="Te lo comparte quien organiza la alfa"
          />
          <small>
            Es solo para crear una cuenta nueva; no es el enlace de sala. Si ya te registraste, recupera la misma
            cuenta.
          </small>
        </label>
      )}
      <button className="auth-submit" data-testid="create-game" disabled={busy} onClick={() => void account.create()}>
        {busy ? 'CONECTANDO…' : 'DESPERTAR →'}
      </button>
      <button className="auth-link" onClick={() => account.setPage('recover')}>
        Ya tengo una cuenta · Recuperarla
      </button>
    </>
  );
}

function JoinForm({ account }: { account: Account }) {
  const { session, busy, room, invite } = account;
  return (
    <>
      <h1>Entrar a la sala de tu pareja</h1>
      <p>Tu pareja te compartió un enlace privado. Sigue estos pasos para encontrarse en el apartamento.</p>
      {room && invite ? (
        <div className="join-invitation-card" data-testid="join-invitation-ready">
          <span className="join-check" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>Invitación lista · sala {room}</strong>
            <small>La invitación reserva la plaza disponible. No necesitas otro código para crear tu cuenta.</small>
            <button type="button" onClick={() => account.setPaste('')}>
              Cambiar o volver a pegar el enlace
            </button>
          </div>
        </div>
      ) : (
        <>
          <label className="auth-field">
            ENLACE DE INVITACIÓN
            <input
              data-testid="join-invitation"
              value={account.paste}
              onChange={(e) => account.setPaste(e.target.value)}
              autoComplete="off"
              placeholder="Abre el enlace o pégalo aquí"
            />
            <small>Si tu pareja te lo mandó por mensaje, ábrelo directamente. Si no, pégalo completo aquí.</small>
          </label>
          {room && (
            <>
              <label className="auth-field">
                CÓDIGO DE SALA
                <input
                  data-testid="join-code"
                  value={room}
                  maxLength={8}
                  onChange={(e) => account.setRoom(e.target.value.toUpperCase())}
                  autoComplete="off"
                />
              </label>
              <label className="auth-field">
                INVITACIÓN PRIVADA
                <input
                  data-testid="join-token"
                  value={invite}
                  onChange={(e) => account.setInvite(e.target.value)}
                  autoComplete="off"
                />
              </label>
            </>
          )}
        </>
      )}
      <ol className="join-steps">
        <li>Escribe tu nombre y elige tu protagonista.</li>
        <li>
          Pulsa <strong>{session ? 'ENTRAR Y JUGAR' : 'CREAR CUENTA Y ENTRAR'}</strong>.
        </li>
        {!session && <li>Guarda el código de recuperación que aparecerá una sola vez.</li>}
      </ol>
      <NameField label="TU NOMBRE" account={account} />
      <CharacterSelector avatar={account.avatar} onPick={account.setAvatar} />
      <button
        className="auth-submit"
        data-testid="join-game"
        disabled={busy || !room || !invite}
        onClick={() => void account.join()}
      >
        {busy ? 'CONECTANDO…' : session ? 'ENTRAR Y JUGAR →' : 'CREAR CUENTA Y ENTRAR →'}
      </button>
      {session && (
        <button
          className="auth-secondary"
          data-testid="join-productivity"
          disabled={busy || !room || !invite}
          onClick={() => void account.joinProductivity()}
        >
          ENTRAR SOLO A PRODUCTIVIDAD
        </button>
      )}
      <button className="auth-link" data-testid="recover-menu" onClick={() => account.setPage('recover')}>
        {session ? '¿Cambiaste de dispositivo?' : '¿Ya tienes cuenta?'} Recuperarla
      </button>
    </>
  );
}

function RecoverForm({ account }: { account: Account }) {
  const { busy } = account,
    [code, setCode] = useState('');
  return (
    <>
      <h1>Recupera tu cuenta</h1>
      <p>
        El código de un solo uso rota al recuperarla y revoca sesiones anteriores. Después puedes vincular tu invitación
        otra vez.
      </p>
      <label className="auth-field">
        CÓDIGO DE RECUPERACIÓN
        <input
          data-testid="recovery-input"
          type="password"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="64 caracteres · guardado fuera del navegador"
        />
      </label>
      <button
        className="auth-submit"
        data-testid="recover-account"
        disabled={busy || code.length !== 64}
        onClick={() => void account.recover(code, () => setCode(''))}
      >
        {busy ? 'VERIFICANDO…' : 'RECUPERAR Y ROTAR CÓDIGO →'}
      </button>
      <button className="auth-link" onClick={() => account.setPage('create')}>
        Crear una cuenta nueva
      </button>
    </>
  );
}

/** El código solo se muestra una vez: hay que confirmarlo. */
export function RecoveryDialog({ code, onSaved }: { code: string; onSaved: () => void }) {
  return (
    <div className="recovery-shade">
      <section
        className="recovery-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recovery-title"
        data-testid="recovery-dialog"
      >
        <span className="lesson-label">ANTES DE EMPEZAR</span>
        <h2 id="recovery-title">Anota este código</h2>
        <p>
          Es la llave para volver a tu partida desde otro dispositivo o si se borra el navegador. Solo se muestra ahora.
          Al usarla se cierran las sesiones anteriores y recibes otra.
        </p>
        <code data-testid="recovery-code">{code}</code>
        <button data-testid="recovery-dismiss" onClick={() => onSaved()}>
          YA LO GUARDÉ
        </button>
      </section>
    </div>
  );
}

/** Crear cuenta, unirse o recuperarla. */
export function AuthScreen({
  account,
  recovery,
  settings,
}: {
  account: Account;
  recovery: ReactNode;
  settings: ReactNode;
}) {
  const { page, error, busy } = account;
  return (
    <div className="auth-screen" data-testid={`auth-${page}`}>
      <img className="auth-art" src={titleBackground} alt="" />
      <div className="auth-shade" />
      {/* Mientras se abre la sala se espera: así el aviso sale una sola vez, ya en el juego. */}
      {!busy && recovery}
      <header className="auth-header">
        <a className="brand title-brand" href="#inicio">
          <span className="brand-icon">
            N<span>_</span>
          </span>
          <span>
            NULL<span className="accent">//</span>CITY<small>LA NOCHE SIN NOMBRES</small>
          </span>
        </a>
        <button data-testid="auth-back" onClick={() => account.open('title')}>
          ← VOLVER AL MENÚ
        </button>
      </header>
      <main className="auth-main">
        <section className="auth-card">
          <div className="title-kicker">02:17 A. M.</div>
          {page === 'create' && <CreateForm account={account} />}
          {page === 'join' && <JoinForm account={account} />}
          {page === 'recover' && <RecoverForm account={account} />}
          {error && (
            <p className="feedback error" role="alert" data-testid="lobby-error">
              {error}
            </p>
          )}
          <small className="auth-safety">Partida privada para una o dos personas.</small>
        </section>
      </main>
      {settings}
    </div>
  );
}
