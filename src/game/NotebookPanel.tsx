import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { callJson, type CallInit } from '../api';
import { clipBytes } from '../text';
import './notebook.css';

export type NotebookEntry = {
  id: number;
  ownerId: string;
  category: string;
  title: string;
  tags: string[];
  concept: string;
  district?: number;
  level?: number;
  language: string;
  body: string;
  reviewOn?: string;
  visibility: 'private' | 'shared';
  shared: boolean;
  createdAt: string;
  updatedAt: string;
};
type Practice = {
  district: number;
  level: number;
  activity: string;
  concept: string;
  hintsUsed: number;
  result: string;
  createdAt: string;
};
type Draft = {
  category: string;
  title: string;
  tags: string[];
  concept: string;
  district: number | null;
  level: number | null;
  language: string;
  body: string;
  reviewOn: string;
  visibility: 'private' | 'shared';
};
const fresh = (): Draft => ({
  category: 'note',
  title: '',
  tags: [],
  concept: '',
  district: 1,
  level: 1,
  language: 'text',
  body: '',
  reviewOn: '',
  visibility: 'private',
});
/** Lo que viaja al servidor. Sin título, la primera línea hace de título: escribir solo el cuerpo no debe perderse. */
const payload = (d: Draft, room: string) => ({
  ...d,
  title: d.title.trim() ? d.title : Array.from(d.body.trim().split('\n')[0]).slice(0, 60).join(''),
  tags: d.tags.map((x) => Array.from(x.trim()).slice(0, 32).join('')).filter(Boolean),
  room: d.visibility === 'shared' ? room : '',
});
const draftOf = (entry: NotebookEntry): Draft => ({
  category: entry.category,
  title: entry.title,
  // Se muestran como se escriben («a, b»); al guardar se recortan los espacios.
  tags: entry.tags.map((tag, i) => (i ? ` ${tag}` : tag)),
  concept: entry.concept,
  district: entry.district ?? null,
  level: entry.level ?? null,
  language: entry.language,
  body: entry.body,
  reviewOn: entry.reviewOn ?? '',
  visibility: entry.visibility,
});
/** El apunte abierto: cuál es en el servidor, qué se mandó por última vez y si es de la pareja. */
type Open = { id: number | null; sent: string; readOnly: boolean };
const blank = (): Open => ({ id: null, sent: '', readOnly: false });
/** El día según el reloj de quien juega (AAAA-MM-DD), no el de Greenwich. */
const today = () => new Date().toLocaleDateString('en-CA');
const labels: Record<string, string> = {
  note: 'Apunte',
  code: 'Código',
  error: 'Error frecuente',
  question: 'Pregunta',
  glossary: 'Glosario',
  english: 'Inglés',
  review: 'Repaso',
  interview: 'Entrevista',
  evidence: 'Evidencia',
};
const request = <T,>(path: string, token: string, init?: CallInit) =>
  callJson<T>(path, token, 'No tienes acceso a ese cuaderno.', init);
function highlighted(source: string) {
  const parts = source.split(
    /(\b(?:public|class|static|void|int|double|String|const|let|function|return|SELECT|FROM|WHERE|JOIN|CREATE|TABLE|INSERT|UPDATE|DELETE|if|else|for|while|true|false|null|new)\b|\/\/[^\n]*|--[^\n]*|"[^"\n]*"|'[^'\n]*'|\b\d+(?:\.\d+)?\b)/g,
  );
  return parts.map((part, i) => {
    const cls =
      /^(public|class|static|void|int|double|String|const|let|function|return|SELECT|FROM|WHERE|JOIN|CREATE|TABLE|INSERT|UPDATE|DELETE|if|else|for|while|true|false|null|new)$/.test(
        part,
      )
        ? 'kw'
        : /^(\/\/|--)/.test(part)
          ? 'comment'
          : /^['"]/.test(part)
            ? 'string'
            : /^\d/.test(part)
              ? 'number'
              : '';
    return cls ? (
      <span className={cls} key={i}>
        {part}
      </span>
    ) : (
      part
    );
  });
}
export function NotebookPanel({
  token,
  room,
  playerId,
  onClose,
  evaluation = false,
}: {
  token: string;
  room: string;
  playerId: string;
  onClose: () => void;
  evaluation?: boolean;
}) {
  const [entries, setEntries] = useState<NotebookEntry[]>([]),
    [events, setEvents] = useState<Practice[]>([]),
    [draft, setDraft] = useState<Draft>(fresh),
    [editing, setEditing] = useState<number | null>(null),
    [search, setSearch] = useState(''),
    [category, setCategory] = useState('all'),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [revealed, setRevealed] = useState<number | null>(null),
    [recall, setRecall] = useState('');
  const open = useRef<Open>(blank()),
    latest = useRef(draft),
    queue = useRef(Promise.resolve());
  latest.current = draft;
  const load = useCallback(async () => {
    const [notes, history] = await Promise.all([
      request<NotebookEntry[]>(`/api/notebook?room=${encodeURIComponent(room)}`, token),
      request<Practice[]>('/api/notebook/practice', token),
    ]);
    setEntries(notes);
    setEvents(history);
  }, [room, token]);
  useEffect(() => {
    void load().catch((e) => setMessage(e.message));
  }, [load]);
  const visible = useMemo(
    () =>
      entries.filter(
        (e) =>
          (category === 'all' || e.category === category) &&
          `${e.title} ${e.body} ${e.tags.join(' ')} ${e.concept}`
            .toLocaleLowerCase()
            .includes(search.toLocaleLowerCase()),
      ),
    [entries, category, search],
  );
  // Los guardados van en fila: un doble clic o una red lenta no deben crear el apunte dos veces.
  const save = useCallback(
    (d: Draft, target: Open) => {
      queue.current = queue.current.then(async () => {
        if (target.readOnly || (!d.title.trim() && !d.body.trim())) return;
        const data = payload(d, room),
          json = JSON.stringify(data);
        if (json === target.sent) return;
        setBusy(true);
        try {
          if (target.id) await request(`/api/notebook/${target.id}`, token, { method: 'PUT', json: data });
          else {
            const created = await request<{ id: number }>('/api/notebook', token, { method: 'POST', json: data });
            target.id = created.id;
            if (open.current === target) setEditing(created.id);
          }
          target.sent = json;
          await load();
          setMessage('Guardado en tu bitácora.');
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      });
    },
    [load, room, token],
  );
  const flush = useRef(() => {});
  flush.current = () => save(latest.current, open.current);
  useEffect(() => {
    const timer = window.setTimeout(() => flush.current(), 900);
    return () => window.clearTimeout(timer);
  }, [draft]);
  // Al cerrar no se pierde lo último escrito, y al volver la conexión se reintenta.
  useEffect(() => {
    const retry = () => flush.current();
    window.addEventListener('online', retry);
    return () => {
      window.removeEventListener('online', retry);
      flush.current();
    };
  }, []);
  const edit = (entry: NotebookEntry) => {
    if (open.current.id === entry.id) return;
    flush.current();
    const next = draftOf(entry);
    open.current = {
      id: entry.id,
      sent: JSON.stringify(payload(next, room)),
      readOnly: entry.ownerId !== playerId,
    };
    setEditing(entry.id);
    setDraft(next);
    setMessage(open.current.readOnly ? 'Compartido por tu pareja · solo lectura.' : '');
  };
  const remove = async (id: number) => {
    if (!confirm('¿Eliminar este apunte?')) return;
    try {
      await request(`/api/notebook/${id}`, token, { method: 'DELETE' });
      if (editing === id) {
        open.current = blank();
        setEditing(null);
        setDraft(fresh());
      }
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const exportMarkdown = () => {
    const content = visible
      .map(
        (e) =>
          `# ${e.title}\n\n- Tipo: ${labels[e.category]}\n- Concepto: ${e.concept || '—'}\n- Etiquetas: ${e.tags.join(', ') || '—'}\n- Visibilidad: ${e.visibility === 'private' ? 'Privado' : 'Compartido'}\n\n${e.language === 'text' ? e.body : `\`\`\`${e.language}\n${e.body}\n\`\`\``}`,
      )
      .join('\n\n---\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    a.download = 'null-city-bitacora.md';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const begin = (categoryName = 'note') => {
    flush.current();
    open.current = blank();
    setEditing(null);
    setDraft({ ...fresh(), category: categoryName });
    setMessage('Escribe con tus propias palabras. Se guarda automáticamente.');
  };
  const readOnly = entries.some((e) => e.id === editing && e.ownerId !== playerId);
  return (
    <div className="journal-shade" role="presentation">
      <section
        className={`journal-panel ${evaluation ? 'evaluation-mode' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Bitácora personal"
      >
        <header className="journal-head">
          <div>
            <small>NULL//CITY · ESPACIO PERSONAL</small>
            <h2>Bitácora de aprendizaje</h2>
            <p>Tus apuntes son privados hasta que elijas compartirlos.</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar bitácora">
            CERRAR ×
          </button>
        </header>
        <div className="journal-toolbar">
          <input
            aria-label="Buscar apuntes"
            placeholder="Buscar conceptos, dudas y código…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select aria-label="Filtrar categoría" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Todas las categorías</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button onClick={() => begin()}>＋ NUEVO APUNTE</button>
          <button onClick={exportMarkdown}>EXPORTAR .MD</button>
        </div>
        <div className="journal-body">
          <div className="journal-evaluation-warning">
            <b>Bitácora oculta durante esta evaluación</b>
            <p>
              El juego oculta aquí ejemplos, pistas y apuntes. No puede impedir que se consulte ayuda fuera del juego.
            </p>
          </div>
          <aside className="journal-list">
            <div className="journal-section-label">APUNTES · {visible.length}</div>
            {visible.map((entry) => (
              <button
                className={`journal-row ${editing === entry.id ? 'selected' : ''}`}
                key={entry.id}
                onClick={() => edit(entry)}
              >
                <span>
                  {labels[entry.category]}
                  {entry.visibility === 'shared' ? ' · COMPARTIDO' : ' · PRIVADO'}
                </span>
                <b>{entry.title}</b>
                <small>
                  {entry.concept || entry.tags.join(' · ') || new Date(entry.updatedAt).toLocaleDateString()}
                </small>
              </button>
            ))}
            {!visible.length && (
              <p className="journal-empty">
                Aún no hay apuntes. Puedes empezar con una duda, una idea o un pequeño fragmento.
              </p>
            )}
            <div className="journal-section-label">REPASOS RECOMENDADOS</div>
            {entries
              .filter((e) => e.reviewOn)
              .slice(0, 5)
              .map((e) => (
                <button key={`review-${e.id}`} className="journal-row review-row" onClick={() => edit(e)}>
                  <span>
                    {e.reviewOn! <= today() ? 'HOY / PENDIENTE' : 'PROGRAMADO'} · {e.reviewOn}
                  </span>
                  <b>{e.title}</b>
                </button>
              ))}
          </aside>
          <div className="journal-editor">
            {evaluation ? (
              <div className="journal-blocked">
                <b>Bitácora oculta durante esta evaluación</b>
                <p>
                  La evaluación no muestra ejemplos, pistas ni apuntes relacionados en este panel. Esto organiza la
                  actividad, pero no puede impedir que se consulte ayuda fuera del juego.
                </p>
              </div>
            ) : (
              <>
                <fieldset disabled={readOnly} style={{ display: 'contents' }}>
                  <div className="journal-form-row">
                    <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                      {Object.entries(labels).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Título del apunte"
                      placeholder="Título claro y breve"
                      maxLength={120}
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    />
                    <select
                      aria-label="Visibilidad del apunte"
                      value={draft.visibility}
                      onChange={(e) => setDraft({ ...draft, visibility: e.target.value as Draft['visibility'] })}
                    >
                      <option value="private">Privado</option>
                      <option value="shared">Compartir con pareja</option>
                    </select>
                  </div>
                  <div className="journal-form-row">
                    <input
                      placeholder="Concepto (ej. variables)"
                      maxLength={100}
                      value={draft.concept}
                      onChange={(e) => setDraft({ ...draft, concept: e.target.value })}
                    />
                    <input
                      placeholder="Etiquetas separadas por coma"
                      value={draft.tags.join(',')}
                      onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(',').slice(0, 10) })}
                    />
                    <select
                      aria-label="Lenguaje del fragmento"
                      value={draft.language}
                      onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                    >
                      {['text', 'java', 'sql', 'javascript', 'typescript', 'html', 'css', 'go', 'english'].map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="journal-form-row journal-link-row">
                    <label>
                      Distrito{' '}
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={draft.district ?? ''}
                        onChange={(e) =>
                          setDraft({ ...draft, district: e.target.value ? Number(e.target.value) : null })
                        }
                      />
                    </label>
                    <label>
                      Nivel{' '}
                      <input
                        type="number"
                        min="1"
                        max="6"
                        value={draft.level ?? ''}
                        onChange={(e) => setDraft({ ...draft, level: e.target.value ? Number(e.target.value) : null })}
                      />
                    </label>
                    <label>
                      Repasar el{' '}
                      <input
                        type="date"
                        value={draft.reviewOn}
                        onChange={(e) => setDraft({ ...draft, reviewOn: e.target.value })}
                      />
                    </label>
                  </div>
                  <textarea
                    aria-label="Contenido del apunte"
                    placeholder="Explícalo con tus propias palabras. Puedes guardar dudas, errores, soluciones o código."
                    maxLength={6000}
                    value={draft.body}
                    onChange={(e) => setDraft({ ...draft, body: clipBytes(e.target.value, 6000, draft.body) })}
                  />
                </fieldset>
                <div className="journal-save-line">
                  <span>{busy ? 'Guardando…' : message || 'Guardado automático · 900 ms'}</span>
                  <button disabled={readOnly} onClick={() => save(draft, open.current)}>
                    GUARDAR AHORA
                  </button>
                  {editing && !readOnly && (
                    <button className="danger" onClick={() => void remove(editing)}>
                      ELIMINAR
                    </button>
                  )}
                </div>
                <div className="journal-preview-label">VISTA SEGURA · EL CONTENIDO SE MUESTRA COMO TEXTO</div>
                {draft.language !== 'text' && draft.body && (
                  <pre className="journal-code-preview">{highlighted(draft.body)}</pre>
                )}
              </>
            )}
            {editing && entries.find((e) => e.id === editing) && (
              <section className="recall-card">
                <div>
                  <small>RECUPERACIÓN ACTIVA · SIN PUNTUACIÓN</small>
                  <h3>Recuerda antes de mirar</h3>
                  <p>Oculta tu nota, explica el concepto con tus palabras y piensa en una variante diferente.</p>
                </div>
                {revealed === editing ? (
                  <>
                    <textarea
                      aria-label="Explicación propia"
                      placeholder="¿Cómo lo explicarías sin copiar?"
                      value={recall}
                      onChange={(e) => setRecall(e.target.value)}
                    />
                    <input placeholder="Variante nueva que intentarías resolver" />
                    <button
                      onClick={() => {
                        setRevealed(null);
                        setRecall('');
                      }}
                    >
                      TERMINAR REPASO
                    </button>
                  </>
                ) : (
                  <button onClick={() => setRevealed(editing)}>OCULTAR Y RECORDAR</button>
                )}
              </section>
            )}
            <section className="journal-history">
              <small>PRÁCTICAS RECIENTES · NO SON APROBACIONES</small>
              {events.slice(0, 5).map((e, i) => (
                <p key={i}>
                  D{String(e.district).padStart(2, '0')} · nivel {e.level} · {e.activity} · {e.concept || 'concepto'} ·{' '}
                  {new Date(e.createdAt).toLocaleDateString()} · <b>{e.result}</b>
                </p>
              ))}
              {!events.length && <p>El historial aparecerá cuando registres una actividad.</p>}
            </section>
          </div>
        </div>
        <footer className="journal-foot">
          <span>Tu bitácora ayuda a organizar el aprendizaje; guardar una nota no demuestra dominio.</span>
          <span>El inglés y el código se guardan como texto seguro.</span>
        </footer>
      </section>
    </div>
  );
}
