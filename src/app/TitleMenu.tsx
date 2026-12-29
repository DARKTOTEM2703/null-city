import type { ReactNode } from 'react';
import titleBackground from '../assets/nullcity-title-screen.webp';
import { readParty } from './session';
import type { Account } from './useAccount';

export function Returning() {
  return (
    <div className="title-screen" data-testid="returning">
      <img className="title-art" src={titleBackground} alt="" />
      <div className="title-vignette" />
      <p className="title-returning" role="status">
        Volviendo a tu partida…
      </p>
    </div>
  );
}

type Props = {
  account: Account;
  music: { on: boolean; toggle: () => void };
  recovery: ReactNode;
  settings: ReactNode;
  onSettings: () => void;
};
/** El menú de título. Lo que más conviene va primero: seguir si ya hay cuenta, empezar si no. */
export function TitleMenu({ account, music, recovery, settings, onSettings }: Props) {
  const { session } = account,
    saved = Boolean(session && readParty());
  const continueButton = (
    <button
      key="continue"
      className={session ? 'title-primary' : ''}
      data-testid="continue-game"
      onClick={() => (saved ? void account.resume() : account.setPage(session ? 'join' : 'recover'))}
    >
      <span>CONTINUAR</span>
      <small>{saved ? 'Volver a la partida compartida' : 'Recuperar o vincular una cuenta'}</small>
      <b>→</b>
    </button>
  );
  const newGameButton = (
    <button
      key="new"
      className={session ? '' : 'title-primary'}
      data-testid="new-game-menu"
      onClick={() => account.open('create')}
    >
      <span>NUEVA PARTIDA</span>
      <small>Despierta en tu departamento, a solas o en pareja</small>
      <b>→</b>
    </button>
  );
  return (
    <div className="title-screen" data-testid="title-screen">
      {recovery}
      <img
        className="title-art"
        src={titleBackground}
        alt="NULL//CITY de noche: una pareja contempla la ciudad lluviosa desde la azotea"
      />
      <div className="title-vignette" />
      <div className="title-rain" aria-hidden="true" />
      <header className="title-header">
        <a className="brand title-brand" href="#inicio">
          <span className="brand-icon">
            N<span>_</span>
          </span>
          <span>
            NULL<span className="accent">//</span>CITY<small>UNA HISTORIA PARA UNO O DOS</small>
          </span>
        </a>
        <div>
          <span className="title-online">
            <i /> CIUDAD EN LÍNEA
          </span>
          <button data-testid="menu-settings" onClick={() => onSettings()}>
            ⚙ CONFIGURACIÓN
          </button>
        </div>
      </header>
      <section className="title-menu">
        <span className="title-kicker">CAPÍTULO 1 · LA NOCHE SIN NOMBRES</span>
        <h1>
          La ciudad
          <br />
          <em>todavía escucha.</em>
        </h1>
        <p>02:17 a. m. Se fue la luz y nadie recuerda cómo se llama su calle. Alguien borró la memoria de la ciudad.</p>
        <nav aria-label="Menú principal">
          {session ? [continueButton, newGameButton] : [newGameButton, continueButton]}
          <button data-testid="join-game-menu" onClick={() => account.open('join')}>
            <span>UNIRSE A UNA PARTIDA</span>
            <small>Usa la invitación privada de tu pareja</small>
            <b>→</b>
          </button>
          {session && (
            <button data-testid="open-productivity-from-menu" onClick={() => account.setScreen('productivity')}>
              <span>EXTRAS</span>
              <small>Practicar aparte de la historia</small>
              <b>↗</b>
            </button>
          )}
        </nav>
        {account.error && (
          <p className="title-error" role="alert" data-testid="title-error">
            {account.error}
          </p>
        )}
        <button className="title-music" data-testid="title-music" aria-pressed={music.on} onClick={music.toggle}>
          {music.on ? '♫ MÚSICA AMBIENTAL · ACTIVADA' : '♫ MÚSICA AMBIENTAL · OPCIONAL'}
        </button>
        <div className="title-footnote">
          <span>A SOLAS O EN PAREJA · SIN PRISA</span>
          <span>APRENDES SQL PREGUNTÁNDOLE A LA CIUDAD</span>
        </div>
      </section>
      {settings}
    </div>
  );
}
