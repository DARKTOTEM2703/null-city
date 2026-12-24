import './desk-menu.css';

export type DeskTool = { id: string; name: string; what: string; open: () => void };
/** Todo lo que no es jugar vive aquí: en la computadora de casa o desde Pausa. */
export function DeskMenu({ tools, onClose }: { tools: DeskTool[]; onClose: () => void }) {
  return (
    <div className="desk-shade" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="desk-menu" role="dialog" aria-modal="true" aria-label="Tu escritorio" data-testid="desk-menu">
        <header><h2>Tu escritorio</h2><button onClick={onClose} aria-label="Cerrar escritorio">Cerrar</button></header>
        <ul>{tools.map((t) => <li key={t.id}><button data-testid={t.id} onClick={() => { onClose(); t.open(); }}><b>{t.name}</b><span>{t.what}</span></button></li>)}</ul>
      </section>
    </div>
  );
}
