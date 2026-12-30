import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { QuestView } from '../datavault/VaultQuest';
import { missionDone, saveNarrative } from '../datavault/progress';
import type { WorldAction } from '../game/AdventureFlow';
import { nextHug, type Hug } from '../game/together';
import { sendWorldAction } from '../game/sessionTypes';
import { playCue } from '../game/soundtrack';
import type { DoorView } from '../security/SessionQuest';
import { AWAY } from '../security/DuoQuest';
import { decode, type Beat } from '../security/duo';
import { HOME_STAGE } from '../security/stage';
import type { DoorStop } from '../security/stop';
import { STOPS } from '../security/stops';
import {
  SCENES,
  afterScene,
  autoScene,
  guideFor,
  idleLine,
  loadStory,
  savePlace,
  saveStory,
  sceneForTarget,
  type Guide,
  type Line,
  type SceneId,
  type StoryStep,
  type Where,
} from '../story/chapter1';
import { keepSaved } from '../story/cloudSave';
import { EPILOGUE, FINALE, FINALE_MISSION, STREET, storyComplete } from '../story/finale';
import type { Session } from './session';
import type { Panels } from './usePanels';

// `?free-roam` (o `?e2e-canvas` en pruebas) entra en exploración libre; añadir `&guide` conserva la historia.
export const FREE_ROAM =
  /free-roam|e2e-canvas/.test(window.location.search) && !window.location.search.includes('guide');
const INTRO_KEY = 'nullcity-cinematic-intro-v1';
type HomePlace = Exclude<Where, 'city'>;
type Talk = { scene: SceneId | null; lines: Line[]; ending?: boolean };
type PeerMove = { playerId: string; x: number; y: number; place?: string; sequence: number };

/** Dónde está cada quien. Se recuerda para volver al mismo lugar al recargar. */
function usePlace(playerKey: string, playing: boolean) {
  const [location, setLocation] = useState<'city' | 'home'>('city'),
    [homePlace, setHomePlace] = useState<HomePlace>('home'),
    [fading, setFading] = useState(false);
  const here: Where = location === 'city' ? 'city' : homePlace;
  useEffect(() => {
    setFading(true);
    const timer = window.setTimeout(() => setFading(false), 420);
    return () => window.clearTimeout(timer);
  }, [location]);
  useEffect(() => {
    if (playing && playerKey) savePlace(playerKey, here);
  }, [playing, playerKey, here]);
  const put = useCallback((place: Where) => {
    if (place !== 'city') setHomePlace(place);
    setLocation(place === 'city' ? 'city' : 'home');
  }, []);
  return { location, homePlace, setHomePlace, here, put, fading };
}

/** «Ronda de puertas»: la invitación caduca si la pareja deja de esperar. */
function useDuo(atHome: boolean) {
  const [open, setOpen] = useState(false),
    [peer, setPeer] = useState<(Beat & { at: number }) | null>(null),
    [snoozed, setSnoozed] = useState(false);
  useEffect(() => {
    if (!peer) return;
    const timer = window.setTimeout(() => {
      setPeer(null);
      setSnoozed(false);
    }, AWAY);
    return () => clearTimeout(timer);
  }, [peer]);
  return { open, setOpen, peer, setPeer, snoozed, setSnoozed, active: open && atHome };
}

/** El mundo de una partida: lugar, historia, misiones y lo que manda la pareja. */
export function useWorld(session: Session | null, playing: boolean, busyWithCode: boolean, panels: Panels) {
  const playerKey = session?.playerId ?? '';
  const place = usePlace(playerKey, playing),
    { here } = place,
    atHome = here === 'home',
    inCafe = here === 'cafe',
    duo = useDuo(atHome);
  const [story, setStory] = useState<{ id: string; step: StoryStep }>({ id: '', step: 'wake' }),
    [talk, setTalk] = useState<Talk | null>(null),
    [endOpen, setEndOpen] = useState(false),
    [introOpen, setIntroOpen] = useState(() => !localStorage.getItem(INTRO_KEY)),
    [vaultOpen, setVaultOpen] = useState(false),
    [stop, setStop] = useState<DoorStop | null>(null),
    [consoleOpen, setConsoleOpen] = useState(false),
    [questView, setQuestView] = useState<QuestView | null>(null),
    [questGuide, setQuestGuide] = useState<Guide | null>(null),
    [doorView, setDoorView] = useState<DoorView | null>(null),
    [socialEvent, setSocialEvent] = useState<WorldAction>(null),
    [hug, setHug] = useState<Hug>(null),
    [peerMove, setPeerMove] = useState<PeerMove | null>(null);
  const questZone = useRef<((name: string) => void) | null>(null),
    talkClosedAt = useRef(0);

  const step = story.id === playerKey ? story.step : loadStory(playerKey),
    guided = !FREE_ROAM && step !== 'done',
    finaleSeen = missionDone(playerKey, FINALE_MISSION),
    stopPlace = (stop?.stage ?? HOME_STAGE).place,
    inSession = Boolean(stop) && !duo.active && here === stopPlace,
    inQuest = (vaultOpen && inCafe) || inSession || duo.active;
  const guide = duo.active ? null : inQuest ? questGuide : guided ? guideFor(step, here) : null;
  const latest = useRef({ guided, playerKey });
  latest.current = { guided, playerKey };

  const setStep = useCallback(
    (next: StoryStep) => {
      saveStory(playerKey, next);
      setStory({ id: playerKey, step: next });
    },
    [playerKey],
  );
  const say = (lines: Line[], ending?: boolean) => setTalk({ scene: null, lines, ending });
  /** Al cerrar algo, el mismo toque no debe activar lo que quedó detrás. */
  const settle = () => {
    talkClosedAt.current = performance.now();
  };
  const leaveStop = () => {
    setStop(null);
    setConsoleOpen(false);
    setDoorView(null);
  };
  /** «alone»: ir por una misión no arrastra a la pareja. */
  const travel = useCallback((next: Where, alone = false) => {
    playCue('door');
    place.put(next);
    panels.close('lab');
    if (!alone && !latest.current.guided && (next === 'cafe' || next === 'roof')) sendWorldAction(`go-${next}`);
  }, []);

  // El reto vive en el café: en la historia se retoma solo; en exploración libre termina al salir.
  useEffect(() => {
    if (guided && step === 'vault') setVaultOpen(true);
    else if (!guided && vaultOpen && !inCafe) setVaultOpen(false);
  }, [guided, step, vaultOpen, inCafe]);
  // Cada parada vive en su lugar (casa, azotea o calle): al salir se guarda y se retoma desde Misión.
  useEffect(() => {
    if (stop && !inSession) leaveStop();
  }, [stop, inSession]);
  useEffect(() => {
    if (!duo.open || atHome) return;
    duo.setOpen(false);
    setDoorView(null);
  }, [duo.open, atHome]);
  useEffect(() => {
    if (!playing || !guided || busyWithCode || talk || vaultOpen) return;
    const scene = autoScene(step);
    if (scene) setTalk({ scene, lines: SCENES[scene] });
  }, [playing, guided, busyWithCode, talk, vaultOpen, step]);
  useEffect(() => {
    if (playing && session) return keepSaved(session.playerId, session.token, reload);
  }, [playing, session?.playerId, session?.token]);
  useEffect(() => {
    if (latest.current.guided || !socialEvent) return;
    if (socialEvent.action === 'talk-to-nova' && socialEvent.playerId === playerKey) panels.open('voice');
    else if (socialEvent.action === 'inspect-terminal') panels.open('journal');
  }, [socialEvent]);

  // La invitación espera respuesta; los demás avisos del abrazo se retiran solos.
  useEffect(() => {
    if (!hug || hug === 'invited') return;
    const timer = window.setTimeout(() => setHug(null), 5000);
    return () => clearTimeout(timer);
  }, [hug]);

  /** Vuelve a leer la historia guardada, por ejemplo tras traer la de la cuenta. */
  const reload = useCallback(() => setStory({ id: '', step: 'wake' }), []);
  const closeIntro = () => {
    localStorage.setItem(INTRO_KEY, 'seen');
    setIntroOpen(false);
  };
  const onAction = useCallback((action: string, playerId: string, data?: string) => {
    if (action === 'duo-state') {
      const beat = decode(data);
      if (beat && playerId !== latest.current.playerKey) duo.setPeer({ ...beat, at: Date.now() });
      return;
    }
    setHug((now) => nextHug(now, action, playerId === latest.current.playerKey));
    setSocialEvent((last) => ({ action, playerId, data, sequence: Math.max(Date.now(), (last?.sequence ?? 0) + 1) }));
    if (action === 'robot-run') panels.close('journal');
  }, []);
  const answerHug = (accept: boolean) => {
    if (sendWorldAction(accept ? 'hug-accept' : 'hug-decline')) setHug(null);
  };
  /** La pareja se fue y el servidor olvidó la invitación. */
  const dismissHug = useCallback(() => setHug(null), []);
  const onMove = useCallback(
    (playerId: string, x: number, y: number, at?: string) =>
      setPeerMove({ playerId, x, y, place: at, sequence: Date.now() }),
    [],
  );

  const startDuo = () => {
    panels.close('route');
    travel('home');
    setStop(null);
    setConsoleOpen(false);
    setQuestGuide(null);
    duo.setSnoozed(false);
    duo.setOpen(true);
  };
  const finishDuo = () => {
    duo.setOpen(false);
    setDoorView(null);
    duo.setSnoozed(true);
  };
  const startStop = (id: string) => {
    const next = STOPS.find((s) => s.id === id);
    if (!next) return;
    duo.setOpen(false);
    panels.close('route');
    setConsoleOpen(false);
    setDoorView(null);
    travel((next.stage ?? HOME_STAGE).place, true);
    setQuestGuide(null);
    setStop(next);
    if (!next.load(playerKey)) say(next.intro);
  };
  const doneStops = () => STOPS.filter((s) => missionDone(playerKey, s.mission)).map((s) => s.id);
  // Al cerrar la última parada, la conversación sigue directo con el final.
  const finishStop = () => {
    leaveStop();
    if (!stop) return;
    const all = STOPS.map((s) => s.id),
      ending = !finaleSeen && storyComplete(doneStops(), all);
    if (ending) playCue('alarm');
    say(ending ? [...stop.outro, ...FINALE] : stop.outro, ending);
  };
  const showFinale = () => {
    panels.close('route');
    leaveStop();
    travel('city', true);
    say(FINALE, true);
  };
  const showEpilogue = () => {
    setEndOpen(false);
    travel('balcony', true);
    say(EPILOGUE);
  };
  const openVault = () => setVaultOpen(true);
  const finishVault = () => {
    setVaultOpen(false);
    setConsoleOpen(false);
    setQuestView(null);
    settle();
    if (guided) setStep('clue');
    else say([idleLine('tia')!]);
  };
  const finishStory = () => {
    closeIntro();
    localStorage.setItem(`nullcity-apartment-first-steps-v1:${playerKey}`, 'done');
    setTalk(null);
    setVaultOpen(false);
    setStep('done');
  };
  const closeTalk = () => {
    const closed = talk;
    setTalk(null);
    settle();
    if (closed?.ending) {
      saveNarrative(playerKey, FINALE_MISSION, 'done');
      setEndOpen(true);
    }
    if (!closed?.scene) return;
    setStep(afterScene(closed.scene));
    if (closed.scene === 'tia') setVaultOpen(true);
  };

  /** Lo que una misión en curso atiende por su cuenta. */
  const questOwns = (zone: string) =>
    (vaultOpen && (zone === 'console' || zone.startsWith('crate-'))) ||
    (duo.active && zone.startsWith('session-')) ||
    (inSession &&
      (zone.startsWith('session-') ||
        zone === stop?.stage?.desk.zone ||
        (stopPlace === 'home' && zone.startsWith('computer-'))));
  const DOORS: Record<string, Where> = { 'cafe-door': 'cafe', 'home-door': 'home', door: 'city', exit: 'city' };
  // Puertas (siempre) e historia (mientras dure). Devuelve true si la interacción ya quedó atendida.
  const onZone = (zone: string): boolean => {
    if (talk || performance.now() - talkClosedAt.current < 350) return true;
    if (questOwns(zone)) {
      questZone.current?.(zone);
      return true;
    }
    if (zone === 'eco') {
      panels.open('alerts');
      return true;
    }
    if (DOORS[zone]) {
      travel(DOORS[zone]);
      return true;
    }
    const scene = guided ? sceneForTarget(step, zone) : null,
      line = guided || zone === 'pet' || zone === 'radio' ? idleLine(zone) : null;
    if (scene) setTalk({ scene, lines: SCENES[scene] });
    else if (line) say([line]);
    return Boolean(scene || line);
  };
  const street = useMemo(
    () => ({ awake: finaleSeen, eco: finaleSeen || Boolean(talk?.ending), street: STREET }),
    [finaleSeen, talk?.ending],
  );
  return {
    ...{ ...place, inCafe, travel, street, finaleSeen },
    ...{ step, setStep, guided, guide, talk, closeTalk, settle, introOpen, closeIntro, reload, finishStory },
    ...{ endOpen, setEndOpen, showFinale, showEpilogue },
    ...{ vaultOpen, openVault, finishVault, questView, setQuestView, setQuestGuide },
    ...{ stop, stopPlace, inSession, startStop, finishStop, doneStops, doorView, setDoorView },
    ...{ duo, startDuo, finishDuo, inQuest, consoleOpen, setConsoleOpen, questZone },
    ...{ socialEvent, setSocialEvent, peerMove, onAction, onMove, onZone },
    ...{ hug, answerHug, dismissHug },
  };
}
export type World = ReturnType<typeof useWorld>;
