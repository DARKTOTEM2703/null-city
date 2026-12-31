import { useCallback, useEffect, useState } from 'react';
import type { Party } from '../game/sessionTypes';
import { WorkspacePanel } from '../game/WorkspacePanel';
import { NotebookPanel } from '../game/NotebookPanel';
import { LabWorkbench } from '../labs/LabWorkbench';
import { ManualTraining } from '../training/ManualTraining';
import { BootSequence } from '../training/BootSequence';
import { VoiceAcademy } from '../voice/VoiceAcademy';
import { call } from '../api';
import './productivity.css';

type Session = { playerId: string; token: string; name: string };
type Task = {
  id: number;
  title: string;
  details: string;
  status: 'todo' | 'doing' | 'done';
  dueOn?: string;
  visibility: 'private' | 'shared';
  ownerId: string;
};
type Area = 'agenda' | 'kanban' | 'notebook' | 'editor' | 'review' | 'shared' | 'voice';
const tabs: [Area, string, string][] = [
  ['agenda', '▦', 'Agenda'],
  ['kanban', '▤', 'Kanban'],
  ['notebook', '✎', 'Bitácora'],
  ['editor', '⌘', 'Editor'],
  ['review', '↻', 'Repaso e inglés'],
  ['shared', '♡', 'Proyectos en pareja'],
  ['voice', '♫', 'NULL//VOICE'],
];

export function ProductivityScreen({
  session,
  party,
  onReturn,
}: {
  session: Session;
  party: Party | null;
  onReturn: () => void;
}) {
  const [area, setArea] = useState<Area>('agenda'),
    [tasks, setTasks] = useState<Task[]>([]),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!party) return;
    try {
      const r = await call(`/api/workspace/tasks?room=${encodeURIComponent(party.room)}`, session.token);
      if (!r.ok) throw new Error('No se pudo cargar la agenda.');
      setTasks(await r.json());
    } catch (e) {
      setError((e as Error).message);
    }
  }, [party?.room, session.token]);
  useEffect(() => {
    void load();
  }, [load]);
  const dated = tasks.filter((t) => t.dueOn).sort((a, b) => (a.dueOn || '').localeCompare(b.dueOn || ''));
  return (
    <main className="productivity-screen" data-testid="productivity-screen">
      <header className="productivity-head">
        <div>
          <span className="productivity-kicker">NULL//OS · MODO PRODUCTIVIDAD</span>
          <h1>Tu espacio de trabajo</h1>
          <p>
            Herramientas ligeras para estudiar, organizarse y colaborar. El mundo 2D y su WebSocket están pausados
            mientras estás aquí.
          </p>
        </div>
        <button onClick={onReturn} data-testid="return-to-adventure">
          VOLVER A LA AVENTURA
        </button>
      </header>
      <nav className="productivity-tabs" aria-label="Herramientas de productividad">
        {tabs.map(([id, icon, label]) => (
          <button key={id} aria-current={area === id ? 'page' : undefined} onClick={() => setArea(id)}>
            <span>{icon}</span>
            {label}
          </button>
        ))}
      </nav>
      <section className="productivity-content">
        {area === 'agenda' && (
          <div className="productivity-card">
            <small>AGENDA · FECHAS DE TUS TAREAS</small>
            <h2>Próximas fechas</h2>
            {dated.length ? (
              <ol className="agenda-list">
                {dated.map((t) => (
                  <li key={t.id}>
                    <time>{t.dueOn}</time>
                    <div>
                      <b>{t.title}</b>
                      <span>
                        {t.status === 'done' ? 'Lista' : t.status === 'doing' ? 'En curso' : 'Por hacer'} ·{' '}
                        {t.visibility === 'shared' ? 'Compartida' : 'Personal'}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p>
                Aún no hay tareas con fecha. Abre Kanban para añadir una fecha opcional; no hay recordatorios ni rachas.
              </p>
            )}
            <button onClick={() => setArea('kanban')}>ORGANIZAR EN KANBAN →</button>
          </div>
        )}
        {area === 'kanban' && party && (
          <WorkspacePanel
            token={session.token}
            room={party.room}
            playerId={session.playerId}
            onClose={() => setArea('agenda')}
            embedded
          />
        )}
        {area === 'shared' && party && (
          <WorkspacePanel
            token={session.token}
            room={party.room}
            playerId={session.playerId}
            onClose={() => setArea('agenda')}
            embedded
            initialFilter="shared"
          />
        )}
        {area === 'notebook' && party && (
          <NotebookPanel
            token={session.token}
            room={party.room}
            playerId={session.playerId}
            onClose={() => setArea('agenda')}
          />
        )}
        {area === 'editor' && (
          <div className="productivity-card productivity-editor">
            <small>PRÁCTICA LOCAL · SIN EJECUTAR CÓDIGO EN EL SERVIDOR</small>
            <h2>Editor y laboratorio</h2>
            <p>Plantillas y práctica manual existentes. La ejecución arbitraria de Java permanece deshabilitada.</p>
            <LabWorkbench playerId={session.playerId} />
            <ManualTraining playerId={session.playerId} />
          </div>
        )}
        {area === 'voice' && <VoiceAcademy session={session} onClose={() => setArea('agenda')} />}
        {area === 'review' && party && (
          <div className="productivity-card">
            <small>RECUPERACIÓN ACTIVA · INGLÉS PROGRESIVO</small>
            <h2>Repasa a tu ritmo</h2>
            <p>
              Las actividades y vocabulario de Boot Sequence conservan su nivel de inglés independiente. El repaso no
              cambia monedas ni rachas.
            </p>
            <BootSequence
              playerId={session.playerId}
              token={session.token}
              roleSlot={party.roleSlot}
              peerConnected={false}
              maxLevels={6}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="productivity-error">
            {error}
          </p>
        )}
        {!party && (
          <div className="productivity-card">
            <h2>Vincula tu partida</h2>
            <p>Entra a la sala privada desde el menú para acceder a tareas compartidas y progreso autenticado.</p>
          </div>
        )}
      </section>
      <footer>
        Tu identidad y tus permisos siguen validándose en el backend. La pestaña de productividad no monta Phaser ni
        abre `/ws`.
      </footer>
    </main>
  );
}
