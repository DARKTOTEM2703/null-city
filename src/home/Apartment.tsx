import { useEffect, useRef, useState, type RefObject } from 'react';
import type { QuestView } from '../datavault/VaultQuest';
import { TouchControls, type TouchVector } from '../game/TouchControls';
import type { WorldAction } from '../game/AdventureFlow';
import type { Preferences } from '../game/SettingsPanel';
import { playInteractionCue } from '../game/interactionSound';
import { announcePresence, presence, sendWorldAction, type AvatarChoice, type Party } from '../game/sessionTypes';
import { SPAWNS } from '../game/walkAreas';
import type { DoorView } from '../security/SessionQuest';
import { MemoryCard, RestCard, StyleCard } from './HomeCards';
import { HomeHeader } from './HomeHeader';
import { startHome, type HomeScene, type Place } from './HomeScene';
import { ControlsHint, Onboarding, useOnboarding } from './Onboarding';
import { PLACE_TEXT, placeOf, zoneLabel } from './placeText';
import { useHeldKeys } from './useHeldKeys';
import { useHomeState } from './useHomeState';
import '../game/apartment.css';

type WorldMove = { playerId: string; x: number; y: number; place?: string; sequence: number } | null;
type Props = {
  party: Party;
  playerId: string;
  peerConnected: boolean;
  peerAvatar: AvatarChoice;
  socialEvent: WorldAction;
  worldMove: WorldMove;
  preferences: Preferences;
  paused: boolean;
  initialPlace: Place;
  guided: boolean;
  guideTarget?: string;
  quest: QuestView | null;
  doors: DoorView | null;
  vaultDone: boolean;
  musicOn: boolean;
  onMusic: () => void;
  onLeave: () => void;
  onStudy: () => void;
  onOpenVault: () => void;
  onDesk: () => void;
  onPlace: (place: Place) => void;
  /** Devuelve true si la historia o una misión ya atendió esa zona. */
  onZone: (zone: string) => boolean;
};
/** Siempre el valor del último dibujo, para que la escena lo lea sin volver a montarse. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
const POSES: Record<string, [mine: string, theirs: string]> = {
  sit: ['descansar', 'sentarse contigo'],
  hug: ['abrazar', 'abrazarte'],
  dance: ['bailar', 'bailar contigo'],
};

export function Apartment(props: Props) {
  const { party, playerId, peerConnected, peerAvatar, preferences, paused, guided, doors, onZone } = props;
  const mount = useRef<HTMLDivElement>(null),
    scene = useRef<HomeScene | null>(null),
    touch = useRef<TouchVector>({ x: 0, y: 0 }),
    touchInteract = useRef(false),
    peerAwayRef = useRef(false),
    preferencesRef = useLatest<Preferences | undefined>(preferences),
    pausedRef = useLatest(paused);
  const [place, setPlace] = useState<Place>(props.initialPlace),
    [social, setSocial] = useState(''),
    [hugInvite, setHugInvite] = useState(false),
    [tiaTalk, setTiaTalk] = useState(false);
  const { nearby, step, finish } = useOnboarding(playerId, mount);
  const home = useHomeState(party, () => signal('apartment-changed'));

  const go = (next: Place) => {
    setPlace(next);
    scene.current?.travel(next);
  };
  // Cambiar de lugar funciona aunque la conexión parpadee; avisarle a la pareja, solo si hay conexión.
  const signal = (action: string) => {
    playInteractionCue(preferences);
    if (action === 'hug-request' && !peerConnected)
      return setSocial('Tu pareja aún no está conectada; el abrazo puede esperar.');
    const next = placeOf(action);
    if (next) go(next);
    if (sendWorldAction(action)) {
      if (action === 'hug-invite') setSocial('Invitación enviada; el abrazo solo ocurre si tu pareja acepta.');
    } else if (!next) home.setError('La conexión se está recuperando; inténtalo de nuevo.');
  };
  const interact = (target: string) => {
    if (onZone(target)) return;
    if (target === 'door' || target === 'exit') props.onLeave();
    else if (target === 'tia') setTiaTalk(true);
    else if (target.startsWith('computer-')) {
      finish();
      props.onDesk();
    } else if (target === 'resting-couch' || target === 'bedroom') {
      signal('sit');
      setSocial('Se tomaron una pausa en casa. No cambia el progreso de la misión.');
    }
  };
  const links = {
    mount,
    touch,
    touchInteract,
    peerAwayRef,
    preferencesRef,
    pausedRef,
    peerConnectedRef: useLatest(peerConnected),
    questRef: useLatest(props.quest),
    doorsRef: useLatest(doors),
    guideRef: useLatest(props.guideTarget ?? ''),
    zoneRef: useLatest<((zone: string) => boolean) | undefined>(onZone),
    contextActionRef: useLatest(interact),
    heldKeys: useHeldKeys(mount, preferencesRef, pausedRef),
  };
  const gameRef = useHomeGame(
    scene,
    () =>
      startHome({ ...links, party, peerAvatar, state: home.state, place }, (ready) => {
        scene.current = ready;
        ready.apply(stateRef.current);
        ready.setPeerConnected(links.peerConnectedRef.current);
      }),
    [party.avatar, peerAvatar, preferences.renderer, preferences.internalResolution],
  );
  const stateRef = useLatest(home.state);

  useEffect(() => {
    scene.current?.cameras.main.setZoom(preferences.cameraZoom * preferences.internalResolution);
    scene.current?.setPeerConnected(peerConnected);
    gameRef.current?.loop?.setFPSLimit(preferences.fpsLimit);
  }, [preferences, paused, peerConnected]);
  useEffect(() => scene.current?.apply(home.state), [home.state]);
  useEffect(() => scene.current?.travel(place), [place]);
  // Viajar desde un menú también mueve esta escena cuando ya estaba abierta en otro lugar.
  useEffect(() => setPlace(props.initialPlace), [props.initialPlace]);
  useEffect(() => {
    const move = props.worldMove;
    if (!move || move.playerId === playerId) return;
    peerAwayRef.current = Boolean(move.place && move.place !== place);
    // Su última posición puede ser de antes de irse: sin conexión no se dibuja.
    if (peerAwayRef.current || !peerConnected) scene.current?.setPeerConnected(false);
    else scene.current?.movePeer(move.x, move.y);
  }, [props.worldMove, playerId, place, peerConnected]);
  useEffect(() => {
    [presence.x, presence.y] = SPAWNS[place][party.roleSlot];
    presence.place = place;
    announcePresence();
  }, [place, party.roleSlot]);
  useEffect(() => props.onPlace(place), [place, props.onPlace]);
  useSocialEvents({
    event: props.socialEvent,
    playerId,
    guided,
    scene,
    go,
    setSocial,
    setHugInvite,
    refresh: home.refresh,
  });

  const talk = PLACE_TEXT[place].talk,
    nearLabel = nearby && zoneLabel(nearby, doors?.verb);
  const study = () => {
    finish();
    props.onStudy();
  };
  return (
    <section className="apartment-shell" aria-labelledby="apartment-title" aria-label="Un lugar para volver">
      <HomeHeader
        party={party}
        place={place}
        coins={home.state?.coins ?? 0}
        tiaTalk={tiaTalk}
        setTiaTalk={setTiaTalk}
        setSocial={setSocial}
        signal={signal}
        onOpenVault={props.onOpenVault}
        vaultDone={props.vaultDone}
        musicOn={props.musicOn}
        onMusic={props.onMusic}
        onLeave={props.onLeave}
      />
      <div className="apartment-stage">
        <div
          className="apartment-phaser"
          ref={mount}
          data-testid="apartment-scene"
          aria-label="Apartamento compartido, usa WASD o flechas para caminar"
        />
        {step !== 'done' && <ControlsHint />}
        {step !== 'done' && place === 'home' && (
          <Onboarding step={step} nearby={nearby} peerConnected={peerConnected} onHide={finish} />
        )}
        {nearby && !paused && (
          <div className="apartment-context-prompt" data-testid="apartment-context-prompt">
            <kbd>E</kbd>
            <span>{nearLabel}</span>
          </div>
        )}
        <TouchControls
          onMove={(v) => {
            touch.current = v;
          }}
          onInteract={() => {
            playInteractionCue(preferences);
            if (place === 'home' || nearby) touchInteract.current = true;
            else if (place === 'cafe') {
              setTiaTalk(true);
              setSocial('Tía Pixel les deja dos tazas y baja la música.');
            } else signal('sit');
          }}
          disabled={(place === 'home' || guided) && !nearby}
          label={
            nearLabel || (place === 'home' || guided ? 'Acércate a algo' : place === 'cafe' ? 'Hablar' : 'Descansar')
          }
        />
        <div className="apartment-labels">
          {PLACE_TEXT[place].labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        {talk && (
          <div className="apartment-dialogue" data-testid="social-space-dialogue">
            <div>
              <small>{talk.who}</small>
              <p>{talk.says}</p>
              <small>{talk.english}</small>
            </div>
            <button data-testid="social-space-back" onClick={() => signal('go-home')}>
              VOLVER A CASA
            </button>
          </div>
        )}
      </div>
      <div className="apartment-grid">
        <RestCard
          photoKey={`nullcity-home-photo:${party.room}`}
          peerConnected={peerConnected}
          social={social}
          hugInvite={hugInvite}
          setHugInvite={setHugInvite}
          signal={signal}
          shoot={() => scene.current?.takePhoto()}
          startStudy={study}
        />
        <StyleCard home={home} />
        <MemoryCard peerConnected={peerConnected} />
      </div>
    </section>
  );
}

/** Enciende el juego y lo vuelve a montar solo si cambia algo que Phaser no puede cambiar en marcha. */
function useHomeGame(scene: RefObject<HomeScene | null>, start: () => ReturnType<typeof startHome>, deps: unknown[]) {
  const game = useRef<ReturnType<typeof startHome>['game'] | null>(null);
  useEffect(() => {
    const running = start();
    game.current = running.game;
    return () => {
      running.stop();
      scene.current = null;
      game.current = null;
    };
  }, deps);
  return game;
}

type SocialLinks = {
  event: WorldAction;
  playerId: string;
  guided: boolean;
  scene: RefObject<HomeScene | null>;
  go: (place: Place) => void;
  setSocial: (text: string) => void;
  setHugInvite: (open: boolean) => void;
  refresh: () => void;
};
/** Lo que hace la pareja, contado y mostrado. */
function useSocialEvents({ event, playerId, guided, scene, go, setSocial, setHugInvite, refresh }: SocialLinks) {
  const mountedAt = useRef(Date.now());
  useEffect(() => {
    if (!event) return;
    const own = event.playerId === playerId,
      next = placeOf(event.action),
      pose = POSES[event.action];
    if (event.action === 'hug-invite') {
      setHugInvite(!own);
      setSocial(
        own
          ? 'Invitación enviada; tu pareja decide si aceptar.'
          : 'Tu pareja te invita a un abrazo. Tú decides si aceptar.',
      );
    } else if (event.action === 'hug-decline') {
      setHugInvite(false);
      setSocial('Invitación declinada; pueden seguir su paseo con calma.');
    } else if (next) {
      if (guided || event.sequence < mountedAt.current) return;
      go(next);
      setSocial(
        next === 'cafe' ? 'Llegaron juntos al Café Lúmen.' : 'La azotea tiene una vista tranquila de la ciudad.',
      );
    } else if (event.action === 'apartment-changed' || event.action === 'cooperative-reward') refresh();
    else if (pose) {
      setHugInvite(false);
      scene.current?.react(event.action, own);
      setSocial(own ? `Te pusiste a ${pose[0]}.` : `Tu pareja decidió ${pose[1]}.`);
    }
  }, [event, refresh, playerId]);
}
