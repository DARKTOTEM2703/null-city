import { Suspense, lazy } from 'react';
import { loadPlayed, total } from '../academy/progress';
import { missionDone } from '../datavault/progress';
import { DeskMenu, type DeskTool } from '../game/DeskMenu';
import { InventoryPanel } from '../game/InventoryPanel';
import { MapPanel } from '../game/MapPanel';
import { NotebookPanel } from '../game/NotebookPanel';
import { sendWorldAction, type Party } from '../game/sessionTypes';
import { WorkspacePanel } from '../game/WorkspacePanel';
import { AlertsPanel } from '../story/AlertsPanel';
import { STREET } from '../story/finale';
import { keepsakesFor } from '../story/keepsakes';
import { RouteMap } from '../story/RouteMap';
import { BootSequence } from '../training/BootSequence';
import { VoiceAcademy } from '../voice/VoiceAcademy';
import { InvitePanel, SocialMenu } from './GameParts';
import type { Session } from './session';
import type { Panel, Panels } from './usePanels';
import type { World } from './useWorld';

const Academy = lazy(async () => ({ default: (await import('../academy/Academy')).Academy }));

type Props = {
  session: Session;
  party: Party;
  peer: boolean;
  world: World;
  panels: Panels;
  tools: DeskTool[];
  onSuccess: () => void;
};
/** Todo lo que se abre encima de la partida, menos la pausa y los ajustes. */
export function GameOverlays({ session, party, peer, world, panels, tools, onSuccess }: Props) {
  const { has, open, close } = panels,
    shut = (panel: Panel) => () => close(panel);
  /** La ruta se cierra y abre lo elegido. */
  const from = (act: () => void) => () => {
    close('route');
    act();
  };
  return (
    <>
      {has('route') && (
        <RouteMap
          sqlDone={missionDone(session.playerId, 'datavault-1')}
          done={world.doneStops()}
          finaleSeen={world.finaleSeen}
          onFinale={world.showFinale}
          onAlerts={from(() => open('alerts'))}
          lights={total(loadPlayed(session.playerId))}
          onCity={from(() => open('city'))}
          peerConnected={peer}
          onDuo={world.startDuo}
          onStop={world.startStop}
          onClose={shut('route')}
          onCafe={from(() => {
            world.travel('cafe');
            world.openVault();
          })}
          onNotebook={from(() => open('notebook'))}
          onStreet={from(() => open('journal'))}
        />
      )}
      {has('city') && (
        <Suspense fallback={<div className="scene-loading">Abriendo la ciudad…</div>}>
          <Academy
            playerId={session.playerId}
            onClose={() => {
              close('city');
              world.settle();
            }}
          />
        </Suspense>
      )}
      {has('alerts') && (
        <AlertsPanel
          onSuccess={onSuccess}
          onClose={() => {
            close('alerts');
            world.settle();
          }}
        />
      )}
      {has('desk') && <DeskMenu tools={tools} onClose={shut('desk')} />}
      {has('invite') && <InvitePanel party={party} onClose={shut('invite')} />}
      {has('map') && (
        <MapPanel
          here={world.here}
          street={world.finaleSeen ? STREET : undefined}
          target={world.guide?.target}
          objective={world.guide?.objective}
          onClose={shut('map')}
        />
      )}
      {has('inventory') && (
        <InventoryPanel
          room={party.room}
          token={session.token}
          keepsakes={keepsakesFor((id) => missionDone(session.playerId, id))}
          onChanged={() => sendWorldAction('apartment-changed')}
          onEarn={() => {
            close('inventory');
            open('journal');
          }}
          onClose={shut('inventory')}
        />
      )}
      {has('social') && (
        <SocialMenu
          here={world.here}
          peer={peer}
          onTravel={world.travel}
          onStudy={() => open('lab')}
          onClose={shut('social')}
        />
      )}
      {has('notebook') && (
        <NotebookPanel
          token={session.token}
          room={party.room}
          playerId={session.playerId}
          onClose={shut('notebook')}
          evaluation={has('lesson')}
        />
      )}
      {has('workspace') && (
        <WorkspacePanel
          token={session.token}
          room={party.room}
          playerId={session.playerId}
          onClose={shut('workspace')}
        />
      )}
      {has('voice') && (
        <VoiceAcademy
          session={session}
          onClose={() => {
            close('voice');
            world.setSocialEvent({
              action: 'nova-story-dialogue',
              playerId: session.playerId,
              sequence: Date.now(),
            });
          }}
        />
      )}
      {has('lesson') && (
        <div className="lesson-modal-shade" role="presentation">
          <section className="lesson-modal" role="dialog" aria-modal="true" aria-label="Estación de aprendizaje Java">
            <button className="lesson-modal-close" data-testid="close-java-lesson" onClick={shut('lesson')}>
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
    </>
  );
}
