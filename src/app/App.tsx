import { useRef } from 'react';
import { DEFAULT_PREFERENCES, SettingsPanel } from '../game/SettingsPanel';
import { ProductivityScreen } from '../productivity/ProductivityScreen';
import { loadStory, savePlace } from '../story/chapter1';
import { pushSave } from '../story/cloudSave';
import { AuthScreen, RecoveryDialog } from './AuthScreen';
import { GameScreen } from './GameScreen';
import { tab } from './session';
import { Returning, TitleMenu } from './TitleMenu';
import { useAccount } from './useAccount';
import { useMusic } from './useMusic';
import { usePanels } from './usePanels';
import { usePreferences } from './usePreferences';
import { useFullscreen, useGamepad, useKeyboard } from './useShortcuts';
import { FREE_ROAM, useWorld, type World } from './useWorld';

/** Une las piezas y decide qué pantalla toca. La lógica vive en los «use…»; el dibujo, en cada pantalla. */
export function App() {
  const panels = usePanels(),
    worldRef = useRef<World | null>(null);
  const account = useAccount({
    onEnter: (at, created) => {
      worldRef.current?.put(at);
      panels.close('lab', 'lesson');
      if (created && FREE_ROAM) panels.open('invite');
    },
    onLoaded: (playerId) => {
      worldRef.current?.reload();
      if (loadStory(playerId) === 'done') worldRef.current?.closeIntro();
    },
  });
  const { screen, session, party } = account,
    world = useWorld(session, screen === 'game' && Boolean(party), Boolean(account.recoveryCode), panels);
  worldRef.current = world;
  const { preferences, change, saveState } = usePreferences(session),
    fullscreen = useFullscreen(account.setError),
    controller = useGamepad(panels, preferences.gamepadButtons),
    music = useMusic(screen, world.here === 'city' && world.finaleSeen ? 'awake' : world.here, preferences);
  useKeyboard(panels, preferences, change, world.guided);

  const saveAndExit = async () => {
    if (session) {
      savePlace(session.playerId, world.here);
      account.setBusy(true);
      await pushSave(session.playerId, session.token);
    }
    tab.clear();
    window.location.reload();
  };
  const recovery = account.recoveryCode ? (
    <RecoveryDialog code={account.recoveryCode} onSaved={() => account.setRecoveryCode('')} />
  ) : null;
  const settings = panels.has('settings') ? (
    <SettingsPanel
      value={preferences}
      onChange={change}
      onClose={() => panels.close('settings')}
      onReset={() => change(DEFAULT_PREFERENCES)}
      saveState={saveState}
      controllerConnected={controller}
    />
  ) : null;

  if (screen === 'productivity' && session)
    return (
      <ProductivityScreen session={session} party={party} onReturn={() => account.setScreen(party ? 'game' : 'menu')} />
    );
  if (screen === 'game' && party && session)
    return (
      <GameScreen
        {...{ session, party, world, panels, preferences, music, fullscreen, recovery, settings }}
        saving={account.busy}
        onSaveAndExit={() => void saveAndExit()}
        onStudyOnly={() => account.setScreen('productivity')}
      />
    );
  if (account.returning) return <Returning />;
  if (account.page === 'title')
    return <TitleMenu {...{ account, music, recovery, settings }} onSettings={() => panels.open('settings')} />;
  return <AuthScreen {...{ account, recovery, settings }} />;
}
