import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { callJson, type CallInit } from '../api';
import { clipBytes } from '../text';
import './workspace.css';

type Task = {
  id: number;
  ownerId: string;
  title: string;
  details: string;
  status: 'todo' | 'doing' | 'done';
  priority: 'low' | 'normal' | 'high';
  dueOn?: string;
  visibility: 'private' | 'shared';
  canEdit: boolean;
  createdAt: string;
  updatedAt: string;
};
type Draft = {
  title: string;
  details: string;
  status: Task['status'];
  priority: Task['priority'];
  dueOn: string;
  visibility: Task['visibility'];
};
const emptyDraft = (): Draft => ({
  title: '',
  details: '',
  status: 'todo',
  priority: 'normal',
  dueOn: '',
  visibility: 'private',
});
const columns: [Task['status'], string][] = [
  ['todo', 'Por hacer'],
  ['doing', 'En curso'],
  ['done', 'Listas'],
];
const request = <T,>(path: string, token: string, init?: CallInit) =>
  callJson<T>(path, token, 'No tienes acceso a estas tareas.', init);

export function WorkspacePanel({
  token,
  room,
  playerId,
  onClose,
  embedded = false,
  initialFilter = 'all',
}: {
  token: string;
  room: string;
  playerId: string;
  onClose: () => void;
  embedded?: boolean;
  initialFilter?: 'all' | 'mine' | 'shared';
}) {
  const [tasks, setTasks] = useState<Task[]>([]),
    [draft, setDraft] = useState<Draft>(emptyDraft),
    [adding, setAdding] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [filter, setFilter] = useState<'all' | 'mine' | 'shared'>(initialFilter);
  const load = useCallback(async () => {
    const list = await request<Task[]>(`/api/workspace/tasks?room=${encodeURIComponent(room)}`, token);
    setTasks(list);
  }, [room, token]);
  useEffect(() => {
    void load().catch((e) => setError((e as Error).message));
  }, [load]);
  const visible = useMemo(
    () =>
      tasks.filter((t) => filter === 'all' || (filter === 'mine' ? t.ownerId === playerId : t.visibility === 'shared')),
    [tasks, filter],
  );
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setBusy(true);
    setError('');
    try {
      await request('/api/workspace/tasks', token, {
        method: 'POST',
        json: { ...draft, room: draft.visibility === 'shared' ? room : '' },
      });
      setDraft(emptyDraft());
      setAdding(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const update = async (task: Task, change: Partial<Draft>) => {
    const next = { ...task, ...change };
    setBusy(true);
    setError('');
    try {
      await request(`/api/workspace/tasks/${task.id}`, token, {
        method: 'PUT',
        json: {
          title: next.title,
          details: next.details,
          status: next.status,
          priority: next.priority,
          dueOn: next.dueOn || '',
          visibility: next.visibility,
          room: next.visibility === 'shared' ? room : '',
        },
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (task: Task) => {
    if (!confirm(`¿Eliminar “${task.title}”?`)) return;
    setBusy(true);
    setError('');
    try {
      await request(`/api/workspace/tasks/${task.id}`, token, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`workspace-shade ${embedded ? 'workspace-embedded' : ''}`}>
      <section
        className="workspace-panel"
        role={embedded ? 'region' : 'dialog'}
        aria-modal={embedded ? undefined : true}
        aria-label="NULL//WORKSPACE"
      >
        <header className="workspace-head">
          <div>
            <small>NULL//WORKSPACE · ORGANIZACIÓN PERSONAL Y EN PAREJA</small>
            <h2>Plan de trabajo</h2>
            <p>Un lugar sencillo para ordenar ideas y avanzar a su ritmo.</p>
          </div>
          <button className="workspace-close" onClick={onClose} aria-label="Cerrar espacio de trabajo">
            CERRAR ×
          </button>
        </header>
        <div className="workspace-toolbar">
          <div role="group" aria-label="Filtrar tareas">
            {(['all', 'mine', 'shared'] as const).map((key) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {key === 'all' ? 'Todas' : key === 'mine' ? 'Mis tareas' : 'Compartidas'}
              </button>
            ))}
          </div>
          <button className="workspace-add" onClick={() => setAdding((v) => !v)}>
            {adding ? 'CANCELAR' : '＋ NUEVA TAREA'}
          </button>
        </div>
        {adding && (
          <form className="workspace-form" onSubmit={(e) => void create(e)}>
            <label>
              Tarea
              <input
                autoFocus
                maxLength={120}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Ej. revisar la respuesta del endpoint"
                required
              />
            </label>
            <label>
              Detalle
              <textarea
                maxLength={3000}
                value={draft.details}
                onChange={(e) => setDraft({ ...draft, details: clipBytes(e.target.value, 3000, draft.details) })}
                placeholder="Notas breves y accionables"
              />
            </label>
            <div className="workspace-form-row">
              <label>
                Prioridad
                <select
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as Draft['priority'] })}
                >
                  <option value="low">Tranquila</option>
                  <option value="normal">Normal</option>
                  <option value="high">Importante</option>
                </select>
              </label>
              <label>
                Fecha opcional
                <input
                  type="date"
                  value={draft.dueOn}
                  onChange={(e) => setDraft({ ...draft, dueOn: e.target.value })}
                />
              </label>
              <label>
                Visibilidad
                <select
                  value={draft.visibility}
                  onChange={(e) => setDraft({ ...draft, visibility: e.target.value as Draft['visibility'] })}
                >
                  <option value="private">Solo yo</option>
                  <option value="shared">Compartir con mi pareja</option>
                </select>
              </label>
            </div>
            <button disabled={busy || !draft.title.trim()}>{busy ? 'GUARDANDO…' : 'GUARDAR TAREA'}</button>
          </form>
        )}
        {error && (
          <p className="workspace-error" role="alert">
            {error}
          </p>
        )}
        <div className="workspace-board">
          {columns.map(([status, label]) => (
            <section className="workspace-column" key={status} aria-label={label}>
              <header>
                <h3>{label}</h3>
                <span>{visible.filter((t) => t.status === status).length}</span>
              </header>
              {visible
                .filter((t) => t.status === status)
                .map((task) => (
                  <article className="workspace-task" key={task.id}>
                    <small>
                      {task.visibility === 'shared' ? 'COMPARTIDA' : 'PERSONAL'} ·{' '}
                      {task.priority === 'high' ? 'IMPORTANTE' : task.priority === 'low' ? 'TRANQUILA' : 'NORMAL'}
                    </small>
                    <h4>{task.title}</h4>
                    {task.details && <p>{task.details}</p>}
                    {task.dueOn && <time>Fecha: {task.dueOn}</time>}
                    {task.canEdit ? (
                      <div className="workspace-task-actions">
                        <label>
                          Estado
                          <select
                            aria-label={`Estado de ${task.title}`}
                            disabled={busy}
                            value={task.status}
                            onChange={(e) => void update(task, { status: e.target.value as Task['status'] })}
                          >
                            {columns.map(([value, name]) => (
                              <option key={value} value={value}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button disabled={busy} onClick={() => void remove(task)}>
                          ELIMINAR
                        </button>
                      </div>
                    ) : (
                      <span className="workspace-readonly">Compartida por tu pareja · solo lectura</span>
                    )}
                  </article>
                ))}
              {!visible.some((t) => t.status === status) && (
                <p className="workspace-empty">Este espacio está libre por ahora.</p>
              )}
            </section>
          ))}
        </div>
        <footer className="workspace-foot">
          Tus tareas no cambian monedas, rachas ni progreso académico. Puedes compartirlas o mantenerlas privadas.
        </footer>
      </section>
    </div>
  );
}
