import { useEffect, useRef, useState } from 'react';
import './desk-menu.css';

export type DeskTool = {
  id: string;
  name: string;
  what: string;
  open: () => void;
  /** No hace falta para la historia: vive en «Extras». */ extra?: true;
};
/** Lo que acompaña a la partida, y «Extras» para practicar aparte. Se abre en la computadora de casa o desde Pausa. */
export function DeskMenu({ tools, onClose }: { tools: DeskTool[]; onClose: () => void }) {
  const [extras, setExtras] = useState(false);
  const back = useRef<HTMLButtonElement>(null),
    enter = useRef<HTMLButtonElement>(null),
    moved = useRef(false);
  useEffect(() => {
    if (moved.current) (extras ? back : enter).current?.focus();
  }, [extras]);
  const show = (on: boolean) => {
    moved.current = true;
    setExtras(on);
  };
  const title = extras ? 'Extras' : 'Tu escritorio';
  return (
    <div
      className="desk-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="desk-menu" role="dialog" aria-modal="true" aria-label={title} data-testid="desk-menu">
        <header>
          <h2>{title}</h2>
          <span>
            {extras && (
              <button ref={back} data-testid="extras-back" onClick={() => show(false)}>
                Volver
              </button>
            )}
            <button onClick={onClose} aria-label="Cerrar escritorio">
              Cerrar
            </button>
          </span>
        </header>
        {extras && <p>Para practicar por gusto. No hacen falta para terminar la historia.</p>}
        <ul>
          {tools
            .filter((t) => Boolean(t.extra) === extras)
            .map((t) => (
              <li key={t.id}>
                <button
                  data-testid={t.id}
                  onClick={() => {
                    onClose();
                    t.open();
                  }}
                >
                  <b>{t.name}</b>
                  <span>{t.what}</span>
                </button>
              </li>
            ))}
          {!extras && (
            <li>
              <button ref={enter} data-testid="open-extras" onClick={() => show(true)}>
                <b>Extras</b>
                <span>Practicar aparte de la historia</span>
              </button>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
