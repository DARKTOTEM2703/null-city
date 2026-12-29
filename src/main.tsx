import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { LabWorkbench } from './labs/LabWorkbench';
import { ManualTraining } from './training/ManualTraining';
import { BootSequence } from './training/BootSequence';
import { call, type CallInit } from './api';
import type { AvatarChoice, LinkStatus, Party } from './game/sessionTypes';
import { sendWorldAction } from './game/sessionTypes';
import { PerformancePill } from './game/PerformancePill';
const Academy = lazy(async () => ({ default: (await import('./academy/Academy')).Academy }));
const City = lazy(async () => ({ default: (await import('./game/City')).City }));
import { VaultQuest, type QuestView } from './datavault/VaultQuest';
import { SessionQuest, type DoorView } from './security/SessionQuest';
import { AWAY, DuoQuest } from './security/DuoQuest';
import { decode, type Beat } from './security/duo';
import { STOPS } from './security/stops';
import { keepSaved, openSave, pushSave } from './story/cloudSave';
import type { DoorStop } from './security/stop';
import { HOME_STAGE } from './security/stage';
import { AlertsPanel } from './story/AlertsPanel';
import { loadPlayed, total } from './academy/progress';
import { musicPlaying, musicWanted, playCue, setTheme, setVolumes, startMusic, stopMusic } from './game/soundtrack';
import { DeskMenu, type DeskTool } from './game/DeskMenu';
import { InventoryPanel } from './game/InventoryPanel';
import { MapPanel } from './game/MapPanel';
import { keepsakesFor } from './story/keepsakes';
import { playSuccessCue } from './game/interactionSound';
import type { Guide } from './story/chapter1';
const Apartment = lazy(async () => ({ default: (await import('./game/Apartment')).Apartment }));
import { ProductivityScreen } from './productivity/ProductivityScreen';
import { AdventureFlow, type WorldAction } from './game/AdventureFlow';
import { NotebookPanel } from './game/NotebookPanel';
import { WorkspacePanel } from './game/WorkspacePanel';
import { VoiceAcademy } from './voice/VoiceAcademy';
import { missionDone, saveNarrative } from './datavault/progress';
import { EPILOGUE, FINALE, FINALE_MISSION, STREET, storyComplete } from './story/finale';
import {
  SCENES,
  afterScene,
  autoScene,
  guideFor,
  idleLine,
  loadStory,
  saveStory,
  sceneForTarget,
  STORY_STEPS,
  type Line,
  type SceneId,
  type StoryStep,
  type Where,
  loadPlace,
  savePlace,
} from './story/chapter1';
import { RouteMap } from './story/RouteMap';
import { ChapterEnd, StoryDialogue, StoryEnd, StoryObjective } from './story/StoryUI';
import { DEFAULT_PREFERENCES, SettingsPanel, type Preferences } from './game/SettingsPanel';
import coupleSprites from './assets/nullcity-couple-sprites.webp';
import titleBackground from './assets/nullcity-title-screen.webp';
import './game/game.css';
import './game/adventure-flow.css';
import './game/title-screen.css';

if ('serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
import './game/rpg.css';
import './game/immersive.css';

// `?free-roam` (o `?e2e-canvas` en pruebas) entra en exploración libre; añadir `&guide` conserva la historia.
const FREE_ROAM = /free-roam|e2e-canvas/.test(window.location.search) && !window.location.search.includes('guide');
type HomePlace = Exclude<Where, 'city'>;
type Session = { playerId: string; token: string; name: string };
const SESSION_KEY = 'nullcity-auth-v1',
  PARTY_KEY = 'nullcity-party-v1';
/** Dónde estaba esta pestaña: recargar vuelve ahí; abrir una nueva empieza en el menú. */
const TAB_KEY = 'nullcity:tab';

async function jsonRequest<T>(path: string, init: CallInit = {}, token?: string): Promise<T> {
  const response = await call(path, token, init).catch(() => {
    throw new Error('No hay conexión con el juego. Tu partida sigue guardada; inténtalo de nuevo en un momento.');
  });
  if (!response.ok)
    throw Object.assign(
      new Error(
        response.status === 429
          ? 'Van muy rápido: espera unos segundos y vuelve a intentarlo.'
          : response.status === 403 && path === '/api/users'
            ? 'No se pudo crear la cuenta: la invitación de sala puede no ser válida, ya se usó o la sala está llena. Si ya tienes cuenta, recupérala.'
            : response.status === 403 && path === '/api/rooms/join'
              ? 'No se pudo entrar. Verifica que abriste el enlace completo y que la sala siga disponible.'
              : response.status === 403
                ? 'Tu cuenta no tiene permiso para esa acción.'
                : response.status === 401
                  ? 'La sesión venció. Regresa al menú y recupera tu cuenta.'
                  : `No se pudo completar la solicitud (${response.status}).`,
      ),
      { status: response.status },
    );
  if (response.status === 204) return undefined as T;
  return response.json();
}

function App() {
  const [showLab, setShowLab] = useState(false),
    [showBootLesson, setShowBootLesson] = useState(false),
    [voiceOpen, setVoiceOpen] = useState(false),
    [location, setLocation] = useState<'city' | 'home'>('city');
  const [menuMusicOn, setMenuMusicOn] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false),
    [vaultTick, setVaultTick] = useState(0);
  const [socialEvent, setSocialEvent] = useState<WorldAction>(null),
    [roomMove, setRoomMove] = useState<{
      playerId: string;
      x: number;
      y: number;
      place?: string;
      sequence: number;
    } | null>(null);
  const [screen, setScreen] = useState<'menu' | 'game' | 'productivity'>('menu'),
    [sceneTransition, setSceneTransition] = useState(false),
    [menuPage, setMenuPage] = useState<'title' | 'create' | 'join' | 'recover'>('title'),
    [avatar, setAvatar] = useState<AvatarChoice>('goth'),
    [name, setName] = useState('Operador'),
    [code, setCode] = useState(''),
    [invite, setInvite] = useState(''),
    [joinPaste, setJoinPaste] = useState(''),
    [signupCode, setSignupCode] = useState(''),
    [recoveryInput, setRecoveryInput] = useState(''),
    [recoveryCode, setRecoveryCode] = useState(''),
    [inviteCopyMessage, setInviteCopyMessage] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [session, setSession] = useState<Session | null>(() => {
      try {
        return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      } catch {
        return null;
      }
    }),
    [party, setParty] = useState<Party | null>(() => {
      try {
        return JSON.parse(localStorage.getItem(PARTY_KEY) || 'null');
      } catch {
        return null;
      }
    });
  const [journalOpen, setJournalOpen] = useState(false),
    [notebookOpen, setNotebookOpen] = useState(false),
    [workspaceOpen, setWorkspaceOpen] = useState(false),
    [settingsOpen, setSettingsOpen] = useState(false),
    [inventoryOpen, setInventoryOpen] = useState(false),
    [alertsOpen, setAlertsOpen] = useState(false),
    [cityOpen, setCityOpen] = useState(false),
    [, setLights] = useState(0),
    [mapOpen, setMapOpen] = useState(false),
    [paused, setPaused] = useState(false),
    [socialOpen, setSocialOpen] = useState(false),
    [inviteOpen, setInviteOpen] = useState(false),
    [controllerConnected, setControllerConnected] = useState(false),
    [fullscreen, setFullscreen] = useState(false),
    [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const inviteTextRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    setSceneTransition(true);
    const timer = window.setTimeout(() => setSceneTransition(false), 420);
    return () => window.clearTimeout(timer);
  }, [location]);
  const [preferences, setPreferences] = useState<Preferences>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nullcity-preferences-pending') || '{}');
      return {
        ...DEFAULT_PREFERENCES,
        ...saved,
        keys: { ...DEFAULT_PREFERENCES.keys, ...saved.keys },
        gamepadButtons: { ...DEFAULT_PREFERENCES.gamepadButtons, ...saved.gamepadButtons },
      };
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });
  const [preferencesLoadedFor, setPreferencesLoadedFor] = useState<string>(() => session?.playerId || 'local');
  const [status, setStatus] = useState<LinkStatus>('disconnected'),
    [peer, setPeer] = useState(false),
    [relayReady, setRelayReady] = useState(false),
    [introOpen, setIntroOpen] = useState(() => !localStorage.getItem('nullcity-cinematic-intro-v1'));
  const [homePlace, setHomePlace] = useState<HomePlace>('home'),
    [story, setStory] = useState<{ id: string; step: StoryStep }>({ id: '', step: 'wake' }),
    [questView, setQuestView] = useState<QuestView | null>(null),
    [questGuide, setQuestGuide] = useState<Guide | null>(null),
    [stopOpen, setStopOpen] = useState<DoorStop | null>(null),
    [doorView, setDoorView] = useState<DoorView | null>(null),
    [duoOpen, setDuoOpen] = useState(false),
    [duoPeer, setDuoPeer] = useState<(Beat & { at: number }) | null>(null),
    [duoSnooze, setDuoSnooze] = useState(false),
    [consoleOpen, setConsoleOpen] = useState(false),
    [deskOpen, setDeskOpen] = useState(false),
    [routeOpen, setRouteOpen] = useState(false),
    questZone = useRef<((name: string) => void) | null>(null),
    [talk, setTalk] = useState<{ scene: SceneId | null; lines: Line[]; ending?: boolean } | null>(null),
    [endOpen, setEndOpen] = useState(false);
  const playerKey = session?.playerId ?? '',
    storyStep = story.id === playerKey ? story.step : loadStory(playerKey),
    guided = !FREE_ROAM && storyStep !== 'done',
    talkClosedAt = useRef(0),
    guidedRef = useRef(guided);
  guidedRef.current = guided;
  const playerIdRef = useRef(playerKey);
  playerIdRef.current = playerKey;
  const setStoryStep = useCallback(
    (step: StoryStep) => {
      saveStory(playerKey, step);
      setStory({ id: playerKey, step });
    },
    [playerKey],
  );
  useEffect(() => {
    if (screen === 'game' && playerKey) savePlace(playerKey, location === 'city' ? 'city' : homePlace);
  }, [screen, playerKey, location, homePlace]);
  const inCafe = location === 'home' && homePlace === 'cafe',
    atHome = location === 'home' && homePlace === 'home',
    inDuo = duoOpen && atHome,
    stopPlace = (stopOpen?.stage ?? HOME_STAGE).place,
    inSession = Boolean(stopOpen) && !inDuo && (location === 'city' ? 'city' : homePlace) === stopPlace,
    inQuest = (vaultOpen && inCafe) || inSession || inDuo,
    guide = inDuo
      ? null
      : inQuest
        ? questGuide
        : guided
          ? guideFor(storyStep, location === 'city' ? 'city' : homePlace)
          : null;
  // El reto vive en el café: en la historia se retoma solo; en exploración libre termina al salir.
  useEffect(() => {
    if (guided && storyStep === 'vault') setVaultOpen(true);
    else if (!guided && vaultOpen && !inCafe) setVaultOpen(false);
  }, [guided, storyStep, vaultOpen, inCafe]);
  // Cada parada vive en su lugar (casa, azotea o calle): al salir se guarda y se retoma desde Misión.
  useEffect(() => {
    if (stopOpen && !inSession) {
      setStopOpen(null);
      setConsoleOpen(false);
      setDoorView(null);
    }
  }, [stopOpen, inSession]);
  // «Ronda de puertas»: solo dura mientras se está en casa. La invitación caduca si la pareja deja de esperar.
  useEffect(() => {
    if (duoOpen && !atHome) {
      setDuoOpen(false);
      setDoorView(null);
    }
  }, [duoOpen, atHome]);
  useEffect(() => {
    if (!duoPeer) return;
    const timer = window.setTimeout(() => {
      setDuoPeer(null);
      setDuoSnooze(false);
    }, AWAY);
    return () => clearTimeout(timer);
  }, [duoPeer]);
  const startDuo = () => {
    setRouteOpen(false);
    travel('home');
    setStopOpen(null);
    setConsoleOpen(false);
    setQuestGuide(null);
    setDuoSnooze(false);
    setDuoOpen(true);
  };
  const startStop = (id: string) => {
    const next = STOPS.find((s) => s.id === id);
    if (!next) return;
    setDuoOpen(false);
    setRouteOpen(false);
    setConsoleOpen(false);
    setDoorView(null);
    travel((next.stage ?? HOME_STAGE).place, true);
    setQuestGuide(null);
    setStopOpen(next);
    if (!next.load(playerKey)) setTalk({ scene: null, lines: next.intro });
  };
  const doneStops = () => STOPS.filter((s) => missionDone(playerKey, s.mission)).map((s) => s.id),
    finaleSeen = missionDone(playerKey, FINALE_MISSION);
  // Al cerrar la última parada, la conversación sigue directo con el final.
  const finishStop = () => {
    setStopOpen(null);
    setConsoleOpen(false);
    setDoorView(null);
    if (!stopOpen) return;
    const ending =
      !finaleSeen &&
      storyComplete(
        doneStops(),
        STOPS.map((s) => s.id),
      );
    if (ending) playCue('alarm');
    setTalk({ scene: null, lines: ending ? [...stopOpen.outro, ...FINALE] : stopOpen.outro, ending });
  };
  const street = useMemo(
    () => ({ awake: finaleSeen, eco: finaleSeen || Boolean(talk?.ending), street: STREET }),
    [finaleSeen, talk?.ending],
  );
  const showFinale = () => {
    setRouteOpen(false);
    setStopOpen(null);
    setConsoleOpen(false);
    setDoorView(null);
    travel('city', true);
    setTalk({ scene: null, lines: FINALE, ending: true });
  };
  const finishQuest = () => {
    setVaultOpen(false);
    setConsoleOpen(false);
    setQuestView(null);
    setVaultTick((t) => t + 1);
    talkClosedAt.current = performance.now();
    if (guidedRef.current) setStoryStep('clue');
    else setTalk({ scene: null, lines: [idleLine('tia')!] });
  };
  const finishStory = () => {
    localStorage.setItem('nullcity-cinematic-intro-v1', 'seen');
    setIntroOpen(false);
    localStorage.setItem(`nullcity-apartment-first-steps-v1:${playerKey}`, 'done');
    setTalk(null);
    setVaultOpen(false);
    setStoryStep('done');
  };
  const closeTalk = () => {
    const scene = talk?.scene;
    setTalk(null);
    talkClosedAt.current = performance.now();
    if (talk?.ending) {
      saveNarrative(playerKey, FINALE_MISSION, 'done');
      setEndOpen(true);
    }
    if (!scene) return;
    setStoryStep(afterScene(scene));
    if (scene === 'tia') setVaultOpen(true);
  };
  useEffect(() => {
    if (screen !== 'game' || !party || !guided || recoveryCode || talk || vaultOpen) return;
    const scene = autoScene(storyStep);
    if (scene) setTalk({ scene, lines: SCENES[scene] });
  }, [screen, party, guided, recoveryCode, talk, vaultOpen, storyStep]);
  const statusCb = useCallback((s: LinkStatus) => setStatus(s), []),
    peerCb = useCallback((v: boolean) => setPeer(v), []),
    moveCb = useCallback(
      (playerId: string, x: number, y: number, place?: string) =>
        setRoomMove({ playerId, x, y, place, sequence: Date.now() }),
      [],
    );
  const actionCb = useCallback((action: string, playerId: string, data?: string) => {
    if (action === 'duo-state') {
      const beat = decode(data);
      if (beat && playerId !== playerIdRef.current) setDuoPeer({ ...beat, at: Date.now() });
      return;
    }
    setSocialEvent((last) => ({ action, playerId, data, sequence: Math.max(Date.now(), (last?.sequence ?? 0) + 1) }));
    if (action === 'robot-run') setJournalOpen(false);
  }, []);
  useEffect(() => {
    if (!session) {
      setPreferencesLoadedFor('local');
      return;
    }
    let active = true;
    setPreferencesLoadedFor('');
    void jsonRequest<Preferences>('/api/preferences', {}, session.token)
      .then((value) => {
        if (active) {
          const merged = {
            ...DEFAULT_PREFERENCES,
            ...value,
            keys: { ...DEFAULT_PREFERENCES.keys, ...value.keys },
            gamepadButtons: { ...DEFAULT_PREFERENCES.gamepadButtons, ...value.gamepadButtons },
          };
          setPreferences(merged);
          localStorage.setItem('nullcity-preferences-pending', JSON.stringify(merged));
          setPreferencesLoadedFor(session.playerId);
        }
      })
      .catch(() => {
        if (active) setPreferencesLoadedFor(session.playerId);
      });
    return () => {
      active = false;
    };
  }, [session?.playerId, session?.token]);
  useEffect(() => {
    if (!session || preferencesLoadedFor !== session.playerId) return;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      void jsonRequest('/api/preferences', { method: 'PUT', json: preferences }, session.token)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [preferences, preferencesLoadedFor, session?.playerId, session?.token]);
  const preferenceChange = useCallback((next: Preferences) => {
    setPreferences(next);
    localStorage.setItem('nullcity-preferences-pending', JSON.stringify(next));
  }, []);
  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError('El navegador no permitió pantalla completa. Usa el modo ventana o revisa sus permisos.');
    }
  }, []);
  // Música: suena desde el primer clic o tecla dentro del juego, salvo que se haya apagado. En el título solo si se pide.
  const toggleMusic = useCallback(() => {
    if (musicPlaying()) stopMusic();
    else startMusic();
    setMenuMusicOn(musicPlaying());
  }, []);
  useEffect(
    () => setVolumes(preferences),
    [preferences.masterVolume, preferences.musicVolume, preferences.effectsVolume, preferences.ambientVolume],
  );
  useEffect(
    () => setTheme(screen !== 'game' ? 'title' : location === 'city' ? (finaleSeen ? 'awake' : 'city') : homePlace),
    [screen, location, homePlace, finaleSeen],
  );
  useEffect(() => {
    if (screen === 'productivity') {
      stopMusic(false);
      setMenuMusicOn(false);
      return;
    }
    if (screen !== 'game' || !musicWanted()) return;
    const wake = () => {
        if (musicWanted() && !musicPlaying()) startMusic();
        setMenuMusicOn(musicPlaying());
        off();
      },
      off = () => {
        window.removeEventListener('pointerdown', wake);
        window.removeEventListener('keydown', wake);
      };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return off;
  }, [screen]);
  useEffect(() => {
    const check = () => setControllerConnected((navigator.getGamepads?.() || []).some(Boolean));
    check();
    window.addEventListener('gamepadconnected', check);
    window.addEventListener('gamepaddisconnected', check);
    const timer = window.setInterval(check, 1200);
    return () => {
      clearInterval(timer);
      window.removeEventListener('gamepadconnected', check);
      window.removeEventListener('gamepaddisconnected', check);
    };
  }, []);
  const toggleMission = useCallback(() => {
    if (journalOpen) setJournalOpen(false);
    else setRouteOpen((v) => !v);
  }, [journalOpen]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'F3') {
        event.preventDefault();
        if (!event.repeat) preferenceChange({ ...preferences, diagnostics: !preferences.diagnostics });
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        event.key !== 'Escape' &&
        (target?.matches('input,textarea,select,[contenteditable="true"]') ||
          target?.closest('[data-editor-active="true"]'))
      )
        return;
      const pressed = event.key.toUpperCase();
      if (guidedRef.current && event.key !== 'Escape' && pressed !== preferences.keys.pause) return;
      if (/^[1-4]$/.test(event.key)) {
        event.preventDefault();
        switch (Number(event.key)) {
          case 1:
            toggleMission();
            break;
          case 2:
            setSocialOpen((v) => !v);
            break;
          case 3:
            setSettingsOpen((v) => !v);
            break;
          case 4:
            setPaused((v) => !v);
        }
        return;
      }
      if (pressed === preferences.keys.journal) {
        event.preventDefault();
        setNotebookOpen((v) => !v);
      } else if (pressed === preferences.keys.missions) {
        event.preventDefault();
        toggleMission();
      } else if (pressed === preferences.keys.inventory) {
        event.preventDefault();
        setInventoryOpen((v) => !v);
      } else if (pressed === preferences.keys.map) {
        event.preventDefault();
        setMapOpen((v) => !v);
      } else if (event.key === 'Escape') {
        if (routeOpen) setRouteOpen(false);
        else if (deskOpen) setDeskOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (notebookOpen) setNotebookOpen(false);
        else if (voiceOpen) setVoiceOpen(false);
        else if (alertsOpen) setAlertsOpen(false);
        else if (inventoryOpen) setInventoryOpen(false);
        else if (mapOpen) setMapOpen(false);
        else if (socialOpen) setSocialOpen(false);
        else if (journalOpen) setJournalOpen(false);
        else setPaused((v) => !v);
      } else if (pressed === preferences.keys.pause) setPaused((v) => !v);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [
    routeOpen,
    toggleMission,
    deskOpen,
    preferences,
    preferenceChange,
    settingsOpen,
    notebookOpen,
    voiceOpen,
    inventoryOpen,
    alertsOpen,
    mapOpen,
    socialOpen,
    journalOpen,
    toggleFullscreen,
  ]);
  useEffect(() => {
    let lastNav = 0;
    const id = window.setInterval(() => {
      const pad = navigator.getGamepads?.()[0];
      if (!pad) return;
      const b = pad.buttons;
      const map = preferences.gamepadButtons,
        current = [
          b[map.journal]?.pressed,
          b[map.inventory]?.pressed,
          b[map.map]?.pressed,
          b[map.pause]?.pressed,
          b[map.interact]?.pressed,
        ].map(Boolean);
      const prev = ((window as any).__nullCityPadEdges as boolean[]) || [];
      if (current[0] && !prev[0]) setNotebookOpen((v) => !v);
      if (current[1] && !prev[1]) setInventoryOpen((v) => !v);
      if (current[2] && !prev[2]) setMapOpen((v) => !v);
      if (current[3] && !prev[3]) setPaused((v) => !v);
      if (current[4] && !prev[4]) {
        const active = document.activeElement as HTMLElement | null;
        if (active?.tagName === 'BUTTON') active.click();
      }
      const panel = document.querySelector('.journal-panel,.settings-panel,.social-menu,.pause-menu,.game-overlay');
      const now = performance.now(),
        dy = pad.axes[1] ?? 0,
        dir = b[12]?.pressed ? -1 : b[13]?.pressed ? 1 : dy < -0.65 ? -1 : dy > 0.65 ? 1 : 0;
      if (panel && dir && now - lastNav > 190) {
        const buttons = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea'));
        const index = buttons.indexOf(document.activeElement as HTMLElement);
        buttons[(index + dir + buttons.length) % buttons.length]?.focus();
        lastNav = now;
      }
      (window as any).__nullCityPadEdges = current;
    }, 100);
    return () => clearInterval(id);
  }, [preferences.gamepadButtons]);
  useEffect(() => {
    if (guidedRef.current) return;
    if (socialEvent?.action === 'talk-to-nova' && socialEvent.playerId === session?.playerId) {
      setVoiceOpen(true);
    } else if (socialEvent?.action === 'inspect-terminal') setJournalOpen(true);
  }, [socialEvent]);
  useEffect(() => {
    const change = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const authenticated = async () => {
    if (session) {
      try {
        await jsonRequest('/api/session', {}, session.token);
        return session;
      } catch (e) {
        // Solo se olvida la sesión si el servidor la rechazó; un corte de red no debe borrar la partida ni crear otra cuenta.
        if ((e as { status?: number }).status === 401) {
          localStorage.removeItem(SESSION_KEY);
          setSession(null);
        }
        throw e;
      }
    }
    const created = await jsonRequest<{ id: string; sessionToken: string; recoveryCode: string }>('/api/users', {
      method: 'POST',
      json: { name: name.trim() || 'Operador', signupCode },
    });
    setSignupCode('');
    setRecoveryCode(created.recoveryCode);
    const next = { playerId: created.id, token: created.sessionToken, name: name.trim() || 'Operador' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    return next;
  };
  /** Trae el avance de la cuenta antes de entrar. */
  const loadSaved = async (current: Session) => {
    await openSave(current.playerId, current.token);
    setStory({ id: '', step: 'wake' });
    if (loadStory(current.playerId) === 'done') {
      localStorage.setItem('nullcity-cinematic-intro-v1', 'seen');
      setIntroOpen(false);
    }
  };
  const persistParty = (next: Party, at: Where = 'home') => {
    localStorage.setItem(PARTY_KEY, JSON.stringify(next));
    setParty(next);
    setHomePlace(at === 'city' ? 'home' : at);
    setLocation(at === 'city' ? 'city' : 'home');
    setShowLab(false);
    setShowBootLesson(false);
    setScreen('game');
    setError('');
  };
  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const current = await authenticated();
      const room = await jsonRequest<{ room: string; token: string }>('/api/rooms', { method: 'POST' }, current.token);
      if (session) await loadSaved(current);
      persistParty({
        room: room.room,
        inviteToken: room.token,
        sessionToken: current.token,
        playerId: current.playerId,
        avatar,
        roleSlot: 'owner',
      });
      setInviteCopyMessage('');
      setInviteOpen(FREE_ROAM);
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const parseJoinPaste = (value: string) => {
    setJoinPaste(value);
    let payload = value.trim();
    const marker = '#join=';
    const markerAt = payload.lastIndexOf(marker);
    if (markerAt >= 0) {
      try {
        payload = decodeURIComponent(payload.slice(markerAt + marker.length));
      } catch {
        payload = '';
      }
    }
    const parts = payload.split(/\s+/);
    if (parts.length === 2 && /^[A-Z0-9]{6}$/i.test(parts[0]) && /^[a-f0-9]{64}$/i.test(parts[1])) {
      setCode(parts[0].toUpperCase());
      setInvite(parts[1]);
    } else {
      setCode('');
      setInvite('');
    }
  };
  useEffect(() => {
    const marker = '#join=';
    if (!window.location.hash.startsWith(marker)) return;
    const raw = window.location.hash.slice(marker.length);
    let payload = '';
    try {
      payload = decodeURIComponent(raw);
    } catch {}
    if (!payload) return;
    parseJoinPaste(payload);
    setMenuPage('join');
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#inicio`);
  }, []);
  const copyPartyInvitation = async () => {
    if (!party) return;
    const payload = `${party.room} ${party.inviteToken}`;
    const value = `${window.location.origin}${window.location.pathname}#join=${encodeURIComponent(payload)}`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(value);
      setInviteCopyMessage(
        '¡Enlace copiado! Al abrirlo, tu pareja elige personaje y entra; si es cuenta nueva, la invitación autoriza su registro.',
      );
    } catch {
      inviteTextRef.current?.focus();
      inviteTextRef.current?.select();
      setInviteCopyMessage('No se pudo copiar automáticamente. El enlace quedó seleccionado; usa Ctrl+C.');
    }
  };
  const join = async () => {
    setBusy(true);
    setError('');
    try {
      if (!session) {
        const created = await jsonRequest<{
          id: string;
          name: string;
          sessionToken: string;
          recoveryCode: string;
          room: string;
          roleSlot: 'guest';
        }>('/api/users', {
          method: 'POST',
          json: {
            name: name.trim() || 'Operador',
            room: code.trim().toUpperCase(),
            inviteToken: invite.trim(),
          },
        });
        const next = { playerId: created.id, token: created.sessionToken, name: created.name };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        setSession(next);
        setName(created.name);
        setRecoveryCode(created.recoveryCode);
        persistParty({
          room: created.room,
          inviteToken: invite.trim(),
          sessionToken: created.sessionToken,
          playerId: created.id,
          avatar,
          roleSlot: created.roleSlot,
        });
        return;
      }
      const current = await authenticated();
      const joined = await jsonRequest<{ room: string; roleSlot: 'owner' | 'guest' }>(
        '/api/rooms/join',
        { method: 'POST', json: { room: code.trim().toUpperCase(), token: invite.trim() } },
        current.token,
      );
      await loadSaved(current);
      persistParty({
        room: joined.room,
        inviteToken: invite.trim(),
        sessionToken: current.token,
        playerId: current.playerId,
        avatar,
        roleSlot: joined.roleSlot,
      });
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const joinProductivity = async () => {
    setBusy(true);
    setError('');
    try {
      if (!session) throw new Error('Recupera tu cuenta primero para entrar desde este dispositivo.');
      const current = await authenticated();
      const joined = await jsonRequest<{ room: string; playerId: string; roleSlot: 'owner' | 'guest' }>(
        '/api/rooms/join',
        { method: 'POST', json: { room: code.trim().toUpperCase(), token: invite.trim() } },
        current.token,
      );
      const next: Party = {
        room: joined.room,
        inviteToken: invite.trim(),
        sessionToken: current.token,
        playerId: current.playerId,
        avatar,
        roleSlot: joined.roleSlot,
      };
      localStorage.setItem(PARTY_KEY, JSON.stringify(next));
      setParty(next);
      setScreen('productivity');
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const resume = async () => {
    setBusy(true);
    setError('');
    try {
      const current = await authenticated();
      const saved = JSON.parse(localStorage.getItem(PARTY_KEY) || 'null') as Party | null;
      if (!saved) throw new Error('No hay una partida guardada en este navegador.');
      await loadSaved(current);
      persistParty(
        { ...saved, playerId: current.playerId, sessionToken: current.token, roleSlot: saved.roleSlot || 'guest' },
        loadPlace(current.playerId),
      );
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  // Recargar la página no debe sacarte del juego.
  const [returning, setReturning] = useState(() =>
      Boolean(sessionStorage.getItem(TAB_KEY) && session && party && !window.location.hash.startsWith('#join=')),
    ),
    returned = useRef(false);
  useEffect(() => {
    if (!returning || returned.current) return;
    returned.current = true;
    if (sessionStorage.getItem(TAB_KEY) === 'productivity') {
      setScreen('productivity');
      setReturning(false);
    } else void resume().finally(() => setReturning(false));
  }, []);
  useEffect(() => {
    if (screen !== 'menu') sessionStorage.setItem(TAB_KEY, screen);
  }, [screen]);
  useEffect(() => {
    if (screen === 'game' && session)
      return keepSaved(session.playerId, session.token, () => setStory({ id: '', step: 'wake' }));
  }, [screen, session?.playerId, session?.token]);
  const saveAndExit = async () => {
    if (session) {
      savePlace(session.playerId, location === 'city' ? 'city' : homePlace);
      setBusy(true);
      await pushSave(session.playerId, session.token);
    }
    sessionStorage.removeItem(TAB_KEY);
    window.location.reload();
  };
  const recoverAccount = async () => {
    setBusy(true);
    setError('');
    try {
      const recovered = await jsonRequest<{ id: string; name: string; sessionToken: string; recoveryCode: string }>(
        '/api/recovery',
        { method: 'POST', json: { recoveryCode: recoveryInput.trim() } },
      );
      const next = { playerId: recovered.id, token: recovered.sessionToken, name: recovered.name };
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setSession(next);
      setName(recovered.name);
      setRecoveryInput('');
      setRecoveryCode(recovered.recoveryCode);
      setMenuPage('join');
      setError('Cuenta recuperada. Guarda el nuevo código; el anterior ya se consumió.');
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  /** «alone»: ir por una misión no arrastra a la pareja. */
  const travel = useCallback((place: Where, alone = false) => {
    playCue('door');
    if (place === 'city') {
      setLocation('city');
      setShowLab(false);
      return;
    }
    setHomePlace(place);
    setLocation('home');
    setShowLab(false);
    if (!alone && !guidedRef.current && (place === 'cafe' || place === 'roof'))
      sendWorldAction(place === 'cafe' ? 'go-cafe' : 'go-roof');
  }, []);
  // Puertas (siempre) e historia (mientras dure). Devuelve true si la interacción ya quedó atendida.
  const onZone = (zone: string) => {
    if (talk || performance.now() - talkClosedAt.current < 350) return true;
    if (vaultOpen && (zone === 'console' || zone.startsWith('crate-'))) {
      questZone.current?.(zone);
      return true;
    }
    if (inDuo && zone.startsWith('session-')) {
      questZone.current?.(zone);
      return true;
    }
    if (
      inSession &&
      (zone.startsWith('session-') ||
        zone === stopOpen?.stage?.desk.zone ||
        (stopPlace === 'home' && zone.startsWith('computer-')))
    ) {
      questZone.current?.(zone);
      return true;
    }
    if (zone === 'eco') {
      setAlertsOpen(true);
      return true;
    }
    if (zone === 'cafe-door' || zone === 'home-door') {
      travel(zone === 'cafe-door' ? 'cafe' : 'home');
      return true;
    }
    if (zone === 'door' || zone === 'exit') {
      travel('city');
      return true;
    }
    if (!guided) {
      const line = zone === 'pet' || zone === 'radio' ? idleLine(zone) : null;
      if (line) setTalk({ scene: null, lines: [line] });
      return Boolean(line);
    }
    const scene = sceneForTarget(storyStep, zone),
      line = idleLine(zone);
    if (scene) setTalk({ scene, lines: SCENES[scene] });
    else if (line) setTalk({ scene: null, lines: [line] });
    return Boolean(scene || line);
  };
  const questSuccess = () => playSuccessCue(preferences);
  const deskTools: DeskTool[] = [
    { id: 'open-route', name: 'Tu ruta', what: 'Qué hacer ahora y qué sigue', open: () => setRouteOpen(true) },
    {
      id: 'open-city',
      name: 'La ciudad entera',
      what: '20 distritos por encender: Java, SQL, web y más',
      open: () => setCityOpen(true),
    },
    { id: 'open-notebook', name: 'Bitácora', what: 'Apuntes, dudas y código', open: () => setNotebookOpen(true) },
    {
      id: 'open-terminal',
      extra: true,
      name: 'Laboratorio',
      what: 'Practicar SQL y código',
      open: () => setShowLab(true),
    },
    { id: 'open-voice', extra: true, name: 'Inglés', what: 'Conversaciones cortas', open: () => setVoiceOpen(true) },
    {
      id: 'open-workspace',
      extra: true,
      name: 'Tareas',
      what: 'Pendientes propios y en pareja',
      open: () => setWorkspaceOpen(true),
    },
    {
      id: 'toggle-music',
      name: menuMusicOn ? 'Apagar la música' : 'Encender la música',
      what: 'El volumen está en Ajustes',
      open: toggleMusic,
    },
    { id: 'open-map', name: 'Mapa', what: 'Dónde está cada cosa', open: () => setMapOpen(true) },
    {
      id: 'open-inventory',
      name: 'Inventario',
      what: 'Monedas, objetos y recuerdos',
      open: () => setInventoryOpen(true),
    },
    {
      id: 'open-productivity',
      extra: true,
      name: 'Solo estudiar',
      what: 'Bitácora, tareas y práctica sin cargar el juego',
      open: () => setScreen('productivity'),
    },
    {
      id: 'fullscreen',
      name: fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa',
      what: 'Cambiar el tamaño del juego',
      open: () => void toggleFullscreen(),
    },
  ];
  const recoveryDialog = recoveryCode ? (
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
        <code data-testid="recovery-code">{recoveryCode}</code>
        <button data-testid="recovery-dismiss" onClick={() => setRecoveryCode('')}>
          YA LO GUARDÉ
        </button>
      </section>
    </div>
  ) : null;

  if (screen === 'productivity' && session)
    return <ProductivityScreen session={session} party={party} onReturn={() => setScreen(party ? 'game' : 'menu')} />;
  if (screen === 'game' && party && session)
    return (
      <div
        className={`app rpg-app ${socialOpen ? 'social-open' : ''} ${showLab || showBootLesson || notebookOpen ? 'study-mode' : ''} ${guided ? 'story-guided' : ''} ${inQuest ? 'quest-on' : ''}`}
        style={{ '--rpg-scale': preferences.uiScale } as React.CSSProperties}
      >
        {recoveryDialog}
        {guided && (
          <div
            className={`story-dark ${STORY_STEPS.indexOf(storyStep) >= STORY_STEPS.indexOf('clue') ? 'lit' : vaultOpen && inCafe ? 'quest' : ''}`}
            aria-hidden="true"
          />
        )}
        {guide && !talk && !consoleOpen && <StoryObjective guide={guide} />}
        {talk && (
          <StoryDialogue
            key={talk.scene ?? talk.lines[0].text}
            lines={talk.lines}
            playerName={session.name}
            onDone={closeTalk}
          />
        )}
        {guided && storyStep === 'end' && !inviteOpen && (
          <ChapterEnd
            onSession={() => {
              finishStory();
              startStop('sesion');
            }}
            peerConnected={peer}
            onInvite={() => setInviteOpen(true)}
            onContinue={finishStory}
          />
        )}
        {endOpen && (
          <StoryEnd
            onContinue={() => {
              setEndOpen(false);
              travel('city');
            }}
            onBalcony={() => {
              setEndOpen(false);
              travel('balcony', true);
              setTalk({ scene: null, lines: EPILOGUE });
            }}
            onNotebook={() => {
              setEndOpen(false);
              setNotebookOpen(true);
            }}
          />
        )}
        {introOpen && !guided && (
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
              <button
                data-testid="intro-continue"
                onClick={() => {
                  localStorage.setItem('nullcity-cinematic-intro-v1', 'seen');
                  setIntroOpen(false);
                }}
              >
                DESPERTAR JUNTOS <span>→</span>
              </button>
              <small>Exploren a su ritmo. Las actividades afectivas son opcionales.</small>
            </section>
          </div>
        )}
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
              {status === 'connected'
                ? 'CONECTADO'
                : status === 'reconnecting'
                  ? 'RECONECTANDO'
                  : status === 'disconnected'
                    ? 'DESCONECTADO'
                    : 'CONECTANDO'}
            </span>
            <span className={`peer-indicator ${peer ? 'online' : ''}`} data-testid="peer-status">
              <i />
              {peer ? 'PAREJA EN LÍNEA' : 'PAREJA AUSENTE'}
            </span>
            <button
              className={`hud-room ${peer ? '' : 'hud-invite-now'}`}
              data-testid="room-code"
              onClick={() => {
                setInviteCopyMessage('');
                setInviteOpen(true);
              }}
            >
              {peer ? `SALA ${party.room} · INVITAR` : 'INVITAR A MI PAREJA'}
            </button>
          </div>
          <nav className="quickbar" aria-label="Accesos del juego">
            <button aria-label="Diario de misiones" data-testid="quest-journal" onClick={toggleMission}>
              ☷<span>MISIÓN</span>
            </button>
            <button
              aria-label="Actividades sociales"
              data-testid="open-social"
              onClick={() => setSocialOpen((v) => !v)}
            >
              ♡<span>JUNTOS</span>
            </button>
            <button aria-label="Configuración" data-testid="open-settings" onClick={() => setSettingsOpen(true)}>
              ⚙<span>AJUSTES</span>
            </button>
            <button aria-label="Pausa" data-testid="pause-game" onClick={() => setPaused((v) => !v)}>
              Ⅱ<span>{paused ? 'VOLVER' : 'PAUSA'}</span>
            </button>
          </nav>
        </div>
        <main id="mundo" className={`rpg-main ${location === 'home' ? 'at-home' : ''}`}>
          <div className="orientation-tip" aria-hidden="true">
            <b>↻</b>
            <span>Para explorar, gira el teléfono a horizontal. El estudio funciona en vertical.</span>
          </div>
          {sceneTransition && <div className="scene-transition" data-testid="scene-transition" aria-hidden="true" />}
          <section
            className={`world rpg-world ${location === 'home' || showLab ? 'world-scene-suspended' : ''}`}
            aria-label="Mundo de NULL//CITY"
            aria-hidden={location === 'home' || showLab}
          >
            <div className="scene rpg-canvas">
              <Suspense fallback={<div className="scene-loading">Cargando escena…</div>}>
                <City
                  active={location === 'city'}
                  party={party}
                  onStatus={statusCb}
                  onPeer={peerCb}
                  onAction={actionCb}
                  onMove={moveCb}
                  relayEnabled={relayReady}
                  preferences={preferences}
                  guideTarget={guide?.target}
                  onZone={onZone}
                  doors={inSession && stopPlace === 'city' ? doorView : null}
                  street={street}
                  paused={
                    paused ||
                    Boolean(talk) ||
                    endOpen ||
                    consoleOpen ||
                    cityOpen ||
                    alertsOpen ||
                    deskOpen ||
                    routeOpen ||
                    location !== 'city' ||
                    showLab ||
                    voiceOpen ||
                    Boolean(showBootLesson) ||
                    Boolean(journalOpen) ||
                    Boolean(notebookOpen) ||
                    Boolean(settingsOpen) ||
                    Boolean(inventoryOpen) ||
                    Boolean(mapOpen)
                  }
                />
              </Suspense>
              <div className="scene-label">
                <span>● {finaleSeen ? 'CIUDAD DESPIERTA' : '02:17 AM'}</span>
                <strong>{finaleSeen ? STREET : 'La calle sin nombre'}</strong>
              </div>
            </div>
          </section>
          {location === 'home' && (
            <Suspense fallback={<div className="scene-loading">Cargando hogar…</div>}>
              <Apartment
                initialPlace={homePlace}
                guided={guided}
                guideTarget={guide?.target}
                onPlace={setHomePlace}
                onZone={onZone}
                onOpenVault={() => setVaultOpen(true)}
                vaultDone={vaultTick >= 0 && missionDone(session.playerId, 'datavault-1')}
                party={party}
                playerId={session.playerId}
                peerConnected={peer}
                peerAvatar={party.avatar === 'goth' ? 'cyberpunk' : 'goth'}
                socialEvent={socialEvent}
                worldMove={roomMove}
                preferences={preferences}
                quest={vaultOpen ? questView : null}
                doors={inSession || inDuo ? doorView : null}
                onDesk={() => setDeskOpen(true)}
                musicOn={menuMusicOn}
                onMusic={toggleMusic}
                paused={
                  paused ||
                  Boolean(talk) ||
                  endOpen ||
                  consoleOpen ||
                  cityOpen ||
                  alertsOpen ||
                  deskOpen ||
                  routeOpen ||
                  showLab ||
                  Boolean(showBootLesson) ||
                  Boolean(notebookOpen) ||
                  Boolean(settingsOpen) ||
                  Boolean(inventoryOpen) ||
                  Boolean(mapOpen)
                }
                onLeave={() => travel('city')}
                onStudy={() => setShowLab(true)}
              />
            </Suspense>
          )}
          {inSession && stopOpen && (
            <SessionQuest
              key={stopOpen.id}
              stop={stopOpen}
              playerId={session.playerId}
              token={session.token}
              roleSlot={party.roleSlot}
              peerConnected={peer}
              event={socialEvent}
              onSend={sendWorldAction}
              onView={setDoorView}
              onGuide={setQuestGuide}
              onConsole={setConsoleOpen}
              onSuccess={questSuccess}
              onDone={finishStop}
              zone={questZone}
            />
          )}
          {inDuo && (
            <DuoQuest
              roleSlot={party.roleSlot}
              peerConnected={peer}
              peer={duoPeer}
              onSend={sendWorldAction}
              onView={setDoorView}
              onSuccess={questSuccess}
              onDone={() => {
                setDuoOpen(false);
                setDoorView(null);
                setDuoSnooze(true);
              }}
              zone={questZone}
            />
          )}
          {duoPeer && !inDuo && !duoSnooze && !guided && (
            <div className="duo-invite" role="status" data-testid="duo-invite">
              <span>Tu pareja te invita a una ronda de puertas.</span>
              <button className="duo-go" data-testid="duo-accept" onClick={startDuo}>
                Jugar
              </button>
              <button data-testid="duo-later" onClick={() => setDuoSnooze(true)}>
                Ahora no
              </button>
            </div>
          )}
          {vaultOpen && (
            <VaultQuest
              playerId={session.playerId}
              token={session.token}
              roleSlot={party.roleSlot}
              peerConnected={peer}
              here={inCafe}
              event={socialEvent}
              onSend={sendWorldAction}
              onView={setQuestView}
              onGuide={setQuestGuide}
              onConsole={setConsoleOpen}
              onSuccess={questSuccess}
              onDone={finishQuest}
              zone={questZone}
            />
          )}
          {showLab && (
            <div className="rpg-lab-view" role="dialog" aria-label="Laboratorios educativos">
              <button className="lesson-modal-close" onClick={() => setShowLab(false)}>
                VOLVER AL MUNDO ×
              </button>
              <LabWorkbench playerId={session.playerId} />
              <ManualTraining playerId={session.playerId} />
            </div>
          )}
          {!guided && (
            <AdventureFlow
              playerId={session.playerId}
              sessionToken={party.sessionToken}
              roleSlot={party.roleSlot}
              peerConnected={peer}
              event={socialEvent}
              onSend={sendWorldAction}
              onTravel={travel}
              onOpenLesson={() => {
                setJournalOpen(false);
                setNotebookOpen(false);
                setShowBootLesson(true);
              }}
              onRelayGate={setRelayReady}
              open={journalOpen}
            />
          )}
        </main>
        {preferences.diagnostics && <PerformancePill connected={status === 'connected'} />}
        {routeOpen && (
          <RouteMap
            sqlDone={missionDone(session.playerId, 'datavault-1')}
            done={doneStops()}
            finaleSeen={finaleSeen}
            onFinale={showFinale}
            onAlerts={() => {
              setRouteOpen(false);
              setAlertsOpen(true);
            }}
            lights={total(loadPlayed(session.playerId))}
            onCity={() => {
              setRouteOpen(false);
              setCityOpen(true);
            }}
            peerConnected={peer}
            onDuo={startDuo}
            onStop={startStop}
            onClose={() => setRouteOpen(false)}
            onCafe={() => {
              setRouteOpen(false);
              travel('cafe');
              setVaultOpen(true);
            }}
            onNotebook={() => {
              setRouteOpen(false);
              setNotebookOpen(true);
            }}
            onStreet={() => {
              setRouteOpen(false);
              setJournalOpen(true);
            }}
          />
        )}
        {cityOpen && (
          <Suspense fallback={<div className="scene-loading">Abriendo la ciudad…</div>}>
            <Academy
              playerId={session.playerId}
              onChanged={() => setLights((n) => n + 1)}
              onClose={() => {
                setCityOpen(false);
                talkClosedAt.current = performance.now();
              }}
            />
          </Suspense>
        )}
        {alertsOpen && (
          <AlertsPanel
            onSuccess={questSuccess}
            onClose={() => {
              setAlertsOpen(false);
              talkClosedAt.current = performance.now();
            }}
          />
        )}
        {deskOpen && <DeskMenu tools={deskTools} onClose={() => setDeskOpen(false)} />}
        {inviteOpen && (
          <div className="game-overlay invite-overlay" role="dialog" aria-modal="true" aria-label="Invitación privada">
            <button className="overlay-close" onClick={() => setInviteOpen(false)}>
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
                ref={inviteTextRef}
                data-testid="invite-share-text"
                readOnly
                value={`${window.location.origin}${window.location.pathname}#join=${encodeURIComponent(`${party.room} ${party.inviteToken}`)}`}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <button data-testid="copy-party-invite" onClick={() => void copyPartyInvitation()}>
              {inviteCopyMessage.startsWith('¡') ? 'LINK COPIADO ✓' : 'COPIAR LINK PARA INVITAR'}
            </button>
            {inviteCopyMessage && (
              <p className="invite-copy-status" role="status">
                {inviteCopyMessage}
              </p>
            )}
            <p className="invite-howto">
              Al abrir el link se carga la invitación. Si la cuenta es nueva, el link autoriza su registro para la plaza
              libre. No compartas tu código de recuperación.
            </p>
            <button className="invite-done" onClick={() => setInviteOpen(false)}>
              LISTO · VOLVER AL JUEGO
            </button>
          </div>
        )}
        {mapOpen && (
          <MapPanel
            here={location === 'city' ? 'city' : homePlace}
            street={finaleSeen ? STREET : undefined}
            target={guide?.target}
            objective={guide?.objective}
            onClose={() => setMapOpen(false)}
          />
        )}
        {inventoryOpen && (
          <InventoryPanel
            room={party.room}
            token={session.token}
            keepsakes={keepsakesFor((id) => missionDone(session.playerId, id))}
            onChanged={() => sendWorldAction('apartment-changed')}
            onEarn={() => {
              setInventoryOpen(false);
              setJournalOpen(true);
            }}
            onClose={() => setInventoryOpen(false)}
          />
        )}
        {socialOpen && (
          <div className="social-shade" role="presentation">
            <section className="social-menu" role="dialog" aria-label="Actividades sociales">
              <header>
                <div>
                  <small>ACTIVIDADES OPCIONALES · SIN EFECTO ACADÉMICO</small>
                  <h2>Un rato juntos</h2>
                </div>
                <button onClick={() => setSocialOpen(false)}>CERRAR ×</button>
              </header>
              <div>
                <button
                  onClick={() => {
                    travel('home');
                    setSocialOpen(false);
                  }}
                >
                  Ir al apartamento
                </button>
                <button
                  onClick={() => {
                    travel('cafe');
                    setSocialOpen(false);
                  }}
                >
                  Café Lúmen
                </button>
                <button
                  onClick={() => {
                    travel('roof');
                    setSocialOpen(false);
                  }}
                >
                  Azotea
                </button>
                <button onClick={() => sendWorldAction('sit')}>Sentarse juntos</button>
                <button onClick={() => sendWorldAction('hug-invite')}>Invitar a un abrazo</button>
                <button onClick={() => sendWorldAction('dance')}>Bailar</button>
                <button onClick={() => sendWorldAction('study-pair')}>Estudiar en pareja</button>
              </div>
              <p>
                Las invitaciones afectivas son opcionales y requieren acuerdo. Puedes cerrar este menú cuando quieras.
              </p>
            </section>
          </div>
        )}
        {paused && (
          <div className="pause-shade">
            <section className="pause-menu" role="dialog" aria-label="Juego en pausa">
              <small>PAUSA LOCAL · TU PAREJA SIGUE EN LA PARTIDA</small>
              <h2>Respira un momento</h2>
              <p>La pausa bloquea tus controles locales y no congela ni detiene a la otra persona.</p>
              <p data-testid="save-note">
                <b>Tu partida se guarda sola.</b> Tu historia y tus misiones quedan en tu cuenta.
              </p>
              <button onClick={() => setPaused(false)}>VOLVER A JUGAR</button>
              <button
                onClick={() => {
                  setSettingsOpen(true);
                  setPaused(false);
                }}
              >
                CONFIGURACIÓN
              </button>
              {guided ? (
                <button
                  data-testid="skip-story"
                  onClick={() => {
                    setPaused(false);
                    finishStory();
                  }}
                >
                  SALTAR LA HISTORIA
                </button>
              ) : (
                <>
                  <button
                    data-testid="open-desk"
                    onClick={() => {
                      setPaused(false);
                      setDeskOpen(true);
                    }}
                  >
                    MI ESCRITORIO
                  </button>
                  <button
                    data-testid="replay-story"
                    onClick={() => {
                      setPaused(false);
                      setJournalOpen(false);
                      travel('home');
                      setStoryStep('wake');
                    }}
                  >
                    REPETIR EL CAPÍTULO 1
                  </button>
                </>
              )}
              <button data-testid="save-exit" disabled={busy} onClick={() => void saveAndExit()}>
                {busy ? 'GUARDANDO…' : 'GUARDAR Y SALIR'}
              </button>
            </section>
          </div>
        )}
        {settingsOpen && (
          <SettingsPanel
            value={preferences}
            onChange={preferenceChange}
            onClose={() => setSettingsOpen(false)}
            onReset={() => preferenceChange(DEFAULT_PREFERENCES)}
            saveState={saveState}
            controllerConnected={controllerConnected}
          />
        )}
        {notebookOpen && (
          <NotebookPanel
            token={session.token}
            room={party.room}
            onClose={() => setNotebookOpen(false)}
            evaluation={showBootLesson}
          />
        )}
        {workspaceOpen && (
          <WorkspacePanel
            token={session.token}
            room={party.room}
            playerId={session.playerId}
            onClose={() => setWorkspaceOpen(false)}
          />
        )}
        {voiceOpen && (
          <VoiceAcademy
            session={session}
            onClose={() => {
              setVoiceOpen(false);
              setSocialEvent({ action: 'nova-story-dialogue', playerId: session.playerId, sequence: Date.now() });
            }}
          />
        )}
        {showBootLesson && (
          <div className="lesson-modal-shade" role="presentation">
            <section className="lesson-modal" role="dialog" aria-modal="true" aria-label="Estación de aprendizaje Java">
              <button
                className="lesson-modal-close"
                data-testid="close-java-lesson"
                onClick={() => setShowBootLesson(false)}
              >
                CERRAR ESTACIÓN ×
              </button>
              <BootSequence
                playerId={session.playerId}
                token={session.token}
                roleSlot={party.roleSlot}
                peerConnected={peer}
                maxLevels={1}
              />
            </section>
          </div>
        )}
      </div>
    );

  const characterSelector = (
    <div className="title-character-selector" role="group" aria-label="Selecciona tu protagonista">
      <span>ELIGE TU PROTAGONISTA</span>
      <div>
        <button
          type="button"
          data-testid="avatar-goth"
          className={avatar === 'goth' ? 'selected' : ''}
          aria-pressed={avatar === 'goth'}
          onClick={() => setAvatar('goth')}
        >
          <span className="title-portrait goth" style={{ backgroundImage: 'url(' + coupleSprites + ')' }} />
          <strong>ÉL</strong>
          <small>Gótico · cabello largo</small>
        </button>
        <button
          type="button"
          data-testid="avatar-cyberpunk"
          className={avatar === 'cyberpunk' ? 'selected' : ''}
          aria-pressed={avatar === 'cyberpunk'}
          onClick={() => setAvatar('cyberpunk')}
        >
          <span className="title-portrait cyber" style={{ backgroundImage: 'url(' + coupleSprites + ')' }} />
          <strong>ELLA</strong>
          <small>Cyberpunk · alternativa</small>
        </button>
      </div>
      <p>Ambos son adultos y forman una pareja en esta historia. Sus opciones de juego y aprendizaje son iguales.</p>
    </div>
  );
  const continueButton = (
      <button
        key="continue"
        className={session ? 'title-primary' : ''}
        data-testid="continue-game"
        onClick={() =>
          session && localStorage.getItem(PARTY_KEY) ? void resume() : setMenuPage(session ? 'join' : 'recover')
        }
      >
        <span>CONTINUAR</span>
        <small>
          {session && localStorage.getItem(PARTY_KEY)
            ? 'Volver a la partida compartida'
            : 'Recuperar o vincular una cuenta'}
        </small>
        <b>→</b>
      </button>
    ),
    newGameButton = (
      <button
        key="new"
        className={session ? '' : 'title-primary'}
        data-testid="new-game-menu"
        onClick={() => {
          setError('');
          setMenuPage('create');
        }}
      >
        <span>NUEVA PARTIDA</span>
        <small>Despierta en tu departamento, a solas o en pareja</small>
        <b>→</b>
      </button>
    );
  if (returning)
    return (
      <div className="title-screen" data-testid="returning">
        <img className="title-art" src={titleBackground} alt="" />
        <div className="title-vignette" />
        <p className="title-returning" role="status">
          Volviendo a tu partida…
        </p>
      </div>
    );
  if (menuPage === 'title')
    return (
      <div className="title-screen" data-testid="title-screen">
        {recoveryDialog}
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
            <button data-testid="menu-settings" onClick={() => setSettingsOpen(true)}>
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
          <p>
            02:17 a. m. Se fue la luz y nadie recuerda cómo se llama su calle. Alguien borró la memoria de la ciudad.
          </p>
          <nav aria-label="Menú principal">
            {session ? [continueButton, newGameButton] : [newGameButton, continueButton]}
            <button
              data-testid="join-game-menu"
              onClick={() => {
                setError('');
                setMenuPage('join');
              }}
            >
              <span>UNIRSE A UNA PARTIDA</span>
              <small>Usa la invitación privada de tu pareja</small>
              <b>→</b>
            </button>
            {session && (
              <button data-testid="open-productivity-from-menu" onClick={() => setScreen('productivity')}>
                <span>EXTRAS</span>
                <small>Practicar aparte de la historia</small>
                <b>↗</b>
              </button>
            )}
          </nav>
          {error && (
            <p className="title-error" role="alert" data-testid="title-error">
              {error}
            </p>
          )}
          <button className="title-music" data-testid="title-music" aria-pressed={menuMusicOn} onClick={toggleMusic}>
            {menuMusicOn ? '♫ MÚSICA AMBIENTAL · ACTIVADA' : '♫ MÚSICA AMBIENTAL · OPCIONAL'}
          </button>
          <div className="title-footnote">
            <span>A SOLAS O EN PAREJA · SIN PRISA</span>
            <span>APRENDES SQL PREGUNTÁNDOLE A LA CIUDAD</span>
          </div>
        </section>
        {settingsOpen && (
          <SettingsPanel
            value={preferences}
            onChange={preferenceChange}
            onClose={() => setSettingsOpen(false)}
            onReset={() => preferenceChange(DEFAULT_PREFERENCES)}
            saveState={saveState}
            controllerConnected={controllerConnected}
          />
        )}
      </div>
    );
  return (
    <div className="auth-screen" data-testid={'auth-' + menuPage}>
      <img className="auth-art" src={titleBackground} alt="" />
      <div className="auth-shade" />
      {
        /* Mientras se abre la sala se espera: así el aviso sale una sola vez, ya en el juego. */ !busy &&
          recoveryDialog
      }
      <header className="auth-header">
        <a className="brand title-brand" href="#inicio">
          <span className="brand-icon">
            N<span>_</span>
          </span>
          <span>
            NULL<span className="accent">//</span>CITY<small>LA NOCHE SIN NOMBRES</small>
          </span>
        </a>
        <button
          data-testid="auth-back"
          onClick={() => {
            setError('');
            setMenuPage('title');
          }}
        >
          ← VOLVER AL MENÚ
        </button>
      </header>
      <main className="auth-main">
        <section className="auth-card">
          <div className="title-kicker">02:17 A. M.</div>
          {menuPage === 'create' && (
            <>
              <h1>¿Quién despierta esta noche?</h1>
              <p>Puedes jugar a solas e invitar a tu pareja cuando quieras.</p>
              <label className="auth-field">
                NOMBRE VISIBLE
                <input
                  data-testid="player-name"
                  value={name}
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="nickname"
                />
              </label>
              {characterSelector}
              {!session && (
                <label className="auth-field">
                  CÓDIGO PERSONAL DE ALFA
                  <input
                    data-testid="signup-code"
                    type="password"
                    autoComplete="off"
                    value={signupCode}
                    onChange={(e) => setSignupCode(e.target.value)}
                    placeholder="Te lo comparte quien organiza la alfa"
                  />
                  <small>
                    Es solo para crear una cuenta nueva; no es el enlace de sala. Si ya te registraste, recupera la
                    misma cuenta.
                  </small>
                </label>
              )}
              <button className="auth-submit" data-testid="create-game" disabled={busy} onClick={() => void create()}>
                {busy ? 'CONECTANDO…' : 'DESPERTAR →'}
              </button>
              <button className="auth-link" onClick={() => setMenuPage('recover')}>
                Ya tengo una cuenta · Recuperarla
              </button>
            </>
          )}
          {menuPage === 'join' && (
            <>
              <h1>Entrar a la sala de tu pareja</h1>
              <p>Tu pareja te compartió un enlace privado. Sigue estos pasos para encontrarse en el apartamento.</p>
              {code && invite ? (
                <div className="join-invitation-card" data-testid="join-invitation-ready">
                  <span className="join-check" aria-hidden="true">
                    ✓
                  </span>
                  <div>
                    <strong>Invitación lista · sala {code}</strong>
                    <small>
                      La invitación reserva la plaza disponible. No necesitas otro código para crear tu cuenta.
                    </small>
                    <button
                      type="button"
                      onClick={() => {
                        setCode('');
                        setInvite('');
                        setJoinPaste('');
                      }}
                    >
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
                      value={joinPaste}
                      onChange={(e) => parseJoinPaste(e.target.value)}
                      autoComplete="off"
                      placeholder="Abre el enlace o pégalo aquí"
                    />
                    <small>
                      Si tu pareja te lo mandó por mensaje, ábrelo directamente. Si no, pégalo completo aquí.
                    </small>
                  </label>
                  {code && (
                    <>
                      <label className="auth-field">
                        CÓDIGO DE SALA
                        <input
                          data-testid="join-code"
                          value={code}
                          maxLength={8}
                          onChange={(e) => setCode(e.target.value.toUpperCase())}
                          autoComplete="off"
                        />
                      </label>
                      <label className="auth-field">
                        INVITACIÓN PRIVADA
                        <input
                          data-testid="join-token"
                          value={invite}
                          onChange={(e) => setInvite(e.target.value)}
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
              <label className="auth-field">
                TU NOMBRE
                <input
                  data-testid="player-name"
                  value={name}
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="nickname"
                />
              </label>
              {characterSelector}
              <button
                className="auth-submit"
                data-testid="join-game"
                disabled={busy || !code || !invite}
                onClick={() => void join()}
              >
                {busy ? 'CONECTANDO…' : session ? 'ENTRAR Y JUGAR →' : 'CREAR CUENTA Y ENTRAR →'}
              </button>
              {session && (
                <button
                  className="auth-secondary"
                  data-testid="join-productivity"
                  disabled={busy || !code || !invite}
                  onClick={() => void joinProductivity()}
                >
                  ENTRAR SOLO A PRODUCTIVIDAD
                </button>
              )}
              <button className="auth-link" data-testid="recover-menu" onClick={() => setMenuPage('recover')}>
                {session ? '¿Cambiaste de dispositivo?' : '¿Ya tienes cuenta?'} Recuperarla
              </button>
            </>
          )}
          {menuPage === 'recover' && (
            <>
              <h1>Recupera tu cuenta</h1>
              <p>
                El código de un solo uso rota al recuperarla y revoca sesiones anteriores. Después puedes vincular tu
                invitación otra vez.
              </p>
              <label className="auth-field">
                CÓDIGO DE RECUPERACIÓN
                <input
                  data-testid="recovery-input"
                  type="password"
                  autoComplete="off"
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value)}
                  placeholder="64 caracteres · guardado fuera del navegador"
                />
              </label>
              <button
                className="auth-submit"
                data-testid="recover-account"
                disabled={busy || recoveryInput.length !== 64}
                onClick={() => void recoverAccount()}
              >
                {busy ? 'VERIFICANDO…' : 'RECUPERAR Y ROTAR CÓDIGO →'}
              </button>
              <button className="auth-link" onClick={() => setMenuPage('create')}>
                Crear una cuenta nueva
              </button>
            </>
          )}
          {error && (
            <p className="feedback error" role="alert" data-testid="lobby-error">
              {error}
            </p>
          )}
          <small className="auth-safety">Partida privada para una o dos personas.</small>
        </section>
      </main>
      {settingsOpen && (
        <SettingsPanel
          value={preferences}
          onChange={preferenceChange}
          onClose={() => setSettingsOpen(false)}
          onReset={() => preferenceChange(DEFAULT_PREFERENCES)}
          saveState={saveState}
          controllerConnected={controllerConnected}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
