import { Suspense, lazy, useEffect } from 'react';
import { VaultQuest } from '../datavault/VaultQuest';
import { missionDone } from '../datavault/progress';
import { AdventureFlow } from '../game/AdventureFlow';
import { HugBanner } from '../game/HugBanner';
import { sendWorldAction, type LinkStatus, type Party } from '../game/sessionTypes';
import type { Preferences } from '../game/SettingsPanel';
import { LabWorkbench } from '../labs/LabWorkbench';
import { DuoQuest } from '../security/DuoQuest';
import { SessionQuest } from '../security/SessionQuest';
import { STREET } from '../story/finale';
import { ManualTraining } from '../training/ManualTraining';
import type { Session } from './session';
import type { Panel, Panels } from './usePanels';
import type { World } from './useWorld';

const City = lazy(async () => ({ default: (await import('../game/City')).City }));
const Apartment = lazy(async () => ({ default: (await import('../home/Apartment')).Apartment }));

/** Con esto abierto, caminar queda en pausa. En la calle también detienen el inglés y el diario. */
const STILL: Panel[] = [
    'pause',
    'city',
    'alerts',
    'desk',
    'route',
    'lab',
    'lesson',
    'notebook',
    'settings',
    'inventory',
    'map',
  ],
  STILL_OUTSIDE: Panel[] = [...STILL, 'voice', 'journal'];

type Props = {
  session: Session;
  party: Party;
  world: World;
  panels: Panels;
  preferences: Preferences;
  music: { on: boolean; toggle: () => void };
  peer: boolean;
  setPeer: (online: boolean) => void;
  setStatus: (status: LinkStatus) => void;
  relay: boolean;
  setRelay: (ready: boolean) => void;
  onSuccess: () => void;
};
/** La calle, el hogar y las misiones que ocurren en ellos. La calle sigue montada en casa porque lleva la conexión. */
export function WorldView({
  session,
  party,
  world,
  panels,
  preferences,
  music,
  peer,
  setPeer,
  setStatus,
  relay,
  setRelay,
  onSuccess,
}: Props) {
  const atHome = world.location === 'home',
    lab = panels.has('lab'),
    busy = Boolean(world.talk) || world.endOpen || world.consoleOpen,
    { duo } = world;
  useEffect(() => {
    if (!peer) world.dismissHug();
  }, [peer, world.dismissHug]);
  /** Lo que toda misión en pareja necesita. */
  const shared = {
    roleSlot: party.roleSlot,
    peerConnected: peer,
    onSend: sendWorldAction,
    onSuccess,
    zone: world.questZone,
  };
  const quest = {
    ...shared,
    playerId: session.playerId,
    token: session.token,
    event: world.socialEvent,
    onGuide: world.setQuestGuide,
    onConsole: world.setConsoleOpen,
  };
  return (
    <main id="mundo" className={`rpg-main ${atHome ? 'at-home' : ''}`}>
      <div className="orientation-tip" aria-hidden="true">
        <b>↻</b>
        <span>Para explorar, gira el teléfono a horizontal. El estudio funciona en vertical.</span>
      </div>
      {world.fading && <div className="scene-transition" data-testid="scene-transition" aria-hidden="true" />}
      <section
        className={`world rpg-world ${atHome || lab ? 'world-scene-suspended' : ''}`}
        aria-label="Mundo de NULL//CITY"
        aria-hidden={atHome || lab}
      >
        <div className="scene rpg-canvas">
          <Suspense fallback={<div className="scene-loading">Cargando escena…</div>}>
            <City
              active={!atHome}
              party={party}
              onStatus={setStatus}
              onPeer={setPeer}
              onAction={world.onAction}
              onMove={world.onMove}
              relayEnabled={relay}
              preferences={preferences}
              guideTarget={world.guide?.target}
              onZone={world.onZone}
              doors={world.inSession && world.stopPlace === 'city' ? world.doorView : null}
              street={world.street}
              paused={busy || atHome || panels.has(...STILL_OUTSIDE)}
            />
          </Suspense>
          <div className="scene-label">
            <span>● {world.finaleSeen ? 'CIUDAD DESPIERTA' : '02:17 AM'}</span>
            <strong>{world.finaleSeen ? STREET : 'La calle sin nombre'}</strong>
          </div>
        </div>
      </section>
      {atHome && (
        <Suspense fallback={<div className="scene-loading">Cargando hogar…</div>}>
          <Apartment
            initialPlace={world.homePlace}
            guided={world.guided}
            guideTarget={world.guide?.target}
            onPlace={world.setHomePlace}
            onZone={world.onZone}
            onOpenVault={world.openVault}
            vaultDone={missionDone(session.playerId, 'datavault-1')}
            party={party}
            playerId={session.playerId}
            peerConnected={peer}
            peerAvatar={party.avatar === 'goth' ? 'cyberpunk' : 'goth'}
            socialEvent={world.socialEvent}
            worldMove={world.peerMove}
            preferences={preferences}
            quest={world.vaultOpen ? world.questView : null}
            doors={world.inSession || duo.active ? world.doorView : null}
            onDesk={() => panels.open('desk')}
            musicOn={music.on}
            onMusic={music.toggle}
            paused={busy || panels.has(...STILL)}
            onLeave={() => world.travel('city')}
            onStudy={() => panels.open('lab')}
          />
        </Suspense>
      )}
      {world.inSession && world.stop && (
        <SessionQuest
          key={world.stop.id}
          {...quest}
          stop={world.stop}
          onView={world.setDoorView}
          onDone={world.finishStop}
        />
      )}
      <HugBanner hug={world.hug} onAnswer={world.answerHug} />
      {duo.active && <DuoQuest {...shared} peer={duo.peer} onView={world.setDoorView} onDone={world.finishDuo} />}
      {duo.peer && !duo.active && !duo.snoozed && !world.guided && (
        <div className="duo-invite" role="status" data-testid="duo-invite">
          <span>Tu pareja te invita a una ronda de puertas.</span>
          <button className="duo-go" data-testid="duo-accept" onClick={world.startDuo}>
            Jugar
          </button>
          <button data-testid="duo-later" onClick={() => duo.setSnoozed(true)}>
            Ahora no
          </button>
        </div>
      )}
      {world.vaultOpen && (
        <VaultQuest {...quest} here={world.inCafe} onView={world.setQuestView} onDone={world.finishVault} />
      )}
      {lab && (
        <div className="rpg-lab-view" role="dialog" aria-label="Laboratorios educativos">
          <button className="lesson-modal-close" onClick={() => panels.close('lab')}>
            VOLVER AL MUNDO ×
          </button>
          <LabWorkbench playerId={session.playerId} />
          <ManualTraining playerId={session.playerId} />
        </div>
      )}
      {!world.guided && (
        <AdventureFlow
          playerId={session.playerId}
          sessionToken={party.sessionToken}
          roleSlot={party.roleSlot}
          peerConnected={peer}
          event={world.socialEvent}
          onSend={sendWorldAction}
          onTravel={world.travel}
          onOpenLesson={() => {
            panels.close('journal', 'notebook');
            panels.open('lesson');
          }}
          onRelayGate={setRelay}
          open={panels.has('journal')}
        />
      )}
    </main>
  );
}
