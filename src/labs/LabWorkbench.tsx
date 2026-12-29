import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { projects } from './templates';
import './lab.css';
import { SqlPlayground } from './SqlPlayground';
import { CodeSymbolBar } from '../components/CodeSymbolBar';
const STORAGE = 'nullcity-labs-v1';
type Saved = Record<string, Record<string, Record<string, string>>>;
export function LabWorkbench({ playerId }: { playerId: string }) {
  const [projectId, setProjectId] = useState(projects[0].id);
  const project = useMemo(() => projects.find((p) => p.id === projectId)!, [projectId]);
  const [saved, setSaved] = useState<Saved>(() => JSON.parse(localStorage.getItem(STORAGE) || '{}'));
  const [path, setPath] = useState(Object.keys(project.files)[0]);
  const [files, setFiles] = useState(project.files);
  useEffect(() => {
    setFiles({ ...project.files, ...saved[playerId]?.[project.id] });
    setPath(Object.keys(project.files)[0]);
  }, [project, playerId]);
  const update = (value: string) => {
    const next = { ...files, [path]: value };
    setFiles(next);
    const all = { ...saved, [playerId]: { ...saved[playerId], [project.id]: next } };
    setSaved(all);
    localStorage.setItem(STORAGE, JSON.stringify(all));
  };
  const exportZip = async () => {
    const zip = new JSZip();
    Object.entries(files).forEach(([name, content]) => zip.file(name, content));
    zip.file(
      'PORTFOLIO.md',
      `# ${project.title}\n\nDesarrollado por: ${playerId}\nTicket: ${project.ticket}\n\nEstado: laboratorio de aprendizaje; revisa TODOs antes de usar en producción.\n`,
    );
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nullcity-${project.id}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="lab">
      <div className="lab-head">
        <div>
          <span className="lesson-label">// LABORATORIO PROFESIONAL</span>
          <h2>Proyectos para continuar en tu computadora</h2>
          <p>
            Aquí lees el ticket, editas los archivos y descargas el ZIP. El juego no compila ni ejecuta Java: eso lo
            haces en tu equipo. Los retos SQL de más abajo sí se ejecutan y se revisan aquí.
          </p>
        </div>
        <label>
          PROYECTO
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="lab-grid">
        <article className="ticket">
          <span className="mission-meta">TICKET DE TRABAJO</span>
          <h3>{project.ticket}</h3>
          <p>{project.summary}</p>
          <p>{project.ticket}</p>
          <div className="divider" />
          <span className="mission-meta">REVISIÓN DE PULL REQUEST</span>
          <p>{project.review}</p>
          <button className="export" onClick={exportZip}>
            ↓ DESCARGAR EL PROYECTO (ZIP)
          </button>
          <small>El proyecto y su progreso se guardan por identificador en este navegador.</small>
        </article>
        <article className="editor">
          <nav className="file-list">
            <strong>EXPLORADOR</strong>
            {Object.keys(files).map((f) => (
              <button className={f === path ? 'selected' : ''} onClick={() => setPath(f)} key={f}>
                {f}
              </button>
            ))}
          </nav>
          <div className="code-area">
            <div className="code-title">
              {path}
              <span>EDICIÓN LOCAL</span>
            </div>
            <CodeSymbolBar
              aria-label={`Archivo ${path}`}
              spellCheck={false}
              value={files[path] || ''}
              onChange={update}
            />
            <div className="editor-note">
              Se guarda en este navegador. Para compilar y correr las pruebas, descarga el proyecto y ábrelo en tu
              editor.
            </div>
          </div>
        </article>
      </div>
      <div className="work-sim">
        <b>SIMULACIÓN LABORAL</b>
        <span>Ticket · investigación de bug · revisión de PR · documentación técnica</span>
        <span>Inglés de trabajo: en Extras, «Inglés»</span>
      </div>
      <SqlPlayground playerId={playerId} />
    </section>
  );
}
