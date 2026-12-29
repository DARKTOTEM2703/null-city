import type { CSSProperties, ReactNode } from 'react';
import { useState } from 'react';
import type { DeskTool } from '../game/DeskMenu';
import { playSuccessCue } from '../game/interactionSound';
import { PerformancePill } from '../game/PerformancePill';
import type { LinkStatus, Party } from '../game/sessionTypes';
import type { Preferences } from '../game/SettingsPanel';
import { STORY_STEPS } from '../story/chapter1';
import { ChapterEnd, StoryDialogue, StoryEnd, StoryObjective } from '../story/StoryUI';
import { GameOverlays } from './GameOverlays';
import { CinematicIntro, Hud } from './GameParts';
import { PauseMenu } from './PauseMenu';
import type { Session } from './session';
import type { Panels } from './usePanels';
import type { World } from './useWorld';
import { WorldView } from './WorldView';

type Props = {
  session: Session;
  party: Party;
  world: World;
  panels: Panels;
  preferences: Preferences;
  music: { on: boolean; toggle: () => void };
  fullscreen: { on: boolean; toggle: () => Promise<void> };
  recovery: ReactNode;
  settings: ReactNode;
  saving: boolean;
  onSaveAndExit: () => void;
  onStudyOnly: () => void;
};
/** Las herramientas del escritorio. «extra»: no hace falta para la historia y vive aparte. */
function deskTools({ panels, music, fullscreen, onStudyOnly }: Props): DeskTool[] {
  const show = (panel: Parameters<Panels['open']>[0]) => () => panels.open(panel);
  return [
    { id: 'open-route', name: 'Tu ruta', what: 'Qué hacer ahora y qué sigue', open: show('route') },
    {
      id: 'open-city',
      name: 'La ciudad entera',
      what: '20 distritos por encender: Java, SQL, web y más',
      open: show('city'),
    },
    { id: 'open-notebook', name: 'Bitácora', what: 'Apuntes, dudas y código', open: show('notebook') },
    { id: 'open-terminal', extra: true, name: 'Laboratorio', what: 'Practicar SQL y código', open: show('lab') },
    { id: 'open-voice', extra: true, name: 'Inglés', what: 'Conversaciones cortas', open: show('voice') },
    {
      id: 'open-workspace',
      extra: true,
      name: 'Tareas',
      what: 'Pendientes propios y en pareja',
      open: show('workspace'),
    },
    {
      id: 'toggle-music',
      name: music.on ? 'Apagar la música' : 'Encender la música',
      what: 'El volumen está en Ajustes',
      open: music.toggle,
    },
    { id: 'open-map', name: 'Mapa', what: 'Dónde está cada cosa', open: show('map') },
    { id: 'open-inventory', name: 'Inventario', what: 'Monedas, objetos y recuerdos', open: show('inventory') },
    {
      id: 'open-productivity',
      extra: true,
      name: 'Solo estudiar',
      what: 'Bitácora, tareas y práctica sin cargar el juego',
      open: onStudyOnly,
    },
    {
      id: 'fullscreen',
      name: fullscreen.on ? 'Salir de pantalla completa' : 'Pantalla completa',
      what: 'Cambiar el tamaño del juego',
      open: () => void fullscreen.toggle(),
    },
  ];
}

export function GameScreen(props: Props) {
  const { session, party, world, panels, preferences, music, recovery, settings, saving, onSaveAndExit } = props;
  const [status, setStatus] = useState<LinkStatus>('disconnected'),
    [peer, setPeer] = useState(false),
    [relay, setRelay] = useState(false);
  const { guided, guide, talk } = world,
    onSuccess = () => playSuccessCue(preferences),
    lit = STORY_STEPS.indexOf(world.step) >= STORY_STEPS.indexOf('clue');
  const classes = [
    'app rpg-app',
    panels.has('social') && 'social-open',
    panels.has('lab', 'lesson', 'notebook') && 'study-mode',
    guided && 'story-guided',
    world.inQuest && 'quest-on',
  ];
  return (
    <div className={classes.filter(Boolean).join(' ')} style={{ '--rpg-scale': preferences.uiScale } as CSSProperties}>
      {recovery}
      {guided && (
        <div
          className={`story-dark ${lit ? 'lit' : world.vaultOpen && world.inCafe ? 'quest' : ''}`}
          aria-hidden="true"
        />
      )}
      {guide && !talk && !world.consoleOpen && <StoryObjective guide={guide} />}
      {talk && (
        <StoryDialogue
          key={talk.scene ?? talk.lines[0].text}
          lines={talk.lines}
          playerName={session.name}
          onDone={world.closeTalk}
        />
      )}
      {guided && world.step === 'end' && !panels.has('invite') && (
        <ChapterEnd
          onSession={() => {
            world.finishStory();
            world.startStop('sesion');
          }}
          peerConnected={peer}
          onInvite={() => panels.open('invite')}
          onContinue={world.finishStory}
        />
      )}
      {world.endOpen && (
        <StoryEnd
          onContinue={() => {
            world.setEndOpen(false);
            world.travel('city');
          }}
          onBalcony={world.showEpilogue}
          onNotebook={() => {
            world.setEndOpen(false);
            panels.open('notebook');
          }}
        />
      )}
      {world.introOpen && !guided && <CinematicIntro onClose={world.closeIntro} />}
      <Hud status={status} peer={peer} room={party.room} finaleSeen={world.finaleSeen} panels={panels} />
      <WorldView
        {...{ session, party, world, panels, preferences, music, peer, setPeer, setStatus, relay, setRelay, onSuccess }}
      />
      {preferences.diagnostics && <PerformancePill connected={status === 'connected'} />}
      <GameOverlays {...{ session, party, peer, world, panels, onSuccess }} tools={deskTools(props)} />
      {panels.has('pause') && <PauseMenu {...{ panels, world, saving, onSaveAndExit }} />}
      {settings}
    </div>
  );
}
