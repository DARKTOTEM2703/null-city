import { useEffect, useRef, useState } from 'react';
import { Code, Editor } from '../Editor';
import { judgeCode, shuffled, type Verdict } from '../judge';
import * as lab from './pedido';

const PHASES = ['Incidente', 'Investigación', 'Hipótesis', 'Implementación', 'Producción', 'Retro'];

/** Incidente → investigación → hipótesis → implementación → producción → retro. No se guarda ni enciende luces. */
export function Lab() {
  const [phase, setPhase] = useState(0),
    [cause, setCause] = useState<number | null>(null),
    [line, setLine] = useState<number | null>(null),
    [code, setCode] = useState(lab.CODIGO.start),
    [verdict, setVerdict] = useState<Verdict | null>(null),
    [say, setSay] = useState<{ ok: boolean; say: string } | null>(null),
    [hints, setHints] = useState(0),
    [misses, setMisses] = useState(0),
    [shown, setShown] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [phase]);
  const go = (n: number) => {
    setSay(null);
    setPhase(n);
  };
  const solved = Boolean(verdict?.ok);
  const run = () => {
    if (solved) return;
    const v = judgeCode(lab.CODIGO, code);
    setVerdict(v);
    if (!v.ok) setMisses((m) => m + 1);
  };
  const material = (
    <>
      <details open={phase === 1 || undefined}>
        <summary>Registro del servidor</summary>
        <pre tabIndex={0}>{lab.LOG.join('\n')}</pre>
      </details>
      <details>
        <summary>Tabla de entregas</summary>
        <div className="ac-table" tabIndex={0} role="region" aria-label="Tabla entregas">
          <table>
            <caption>{lab.TABLA.note}</caption>
            <thead>
              <tr>
                {lab.TABLA.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lab.TABLA.rows.map((r) => (
                <tr key={r[0]}>
                  {r.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Manejador actual</summary>
        <pre tabIndex={0}>
          <Code code={lab.MANEJADOR} lang="java" />
        </pre>
      </details>
    </>
  );
  const status = (v: { ok: boolean; say: string } | null) =>
    v && (
      <p className={`ac-verdict ${v.ok ? 'ok' : 'no'}`} role="status" data-testid="lab-say">
        {v.say}
      </p>
    );
  return (
    <div className="ac-lab" data-testid="lab">
      <div className="ac-task">
        <small>
          Laboratorio de práctica · Paso {phase + 1} de {PHASES.length} · No se guarda al salir
        </small>
        <h3 ref={title} tabIndex={-1}>
          {PHASES[phase]}
        </h3>

        {phase === 0 && (
          <>
            <p>{lab.INCIDENTE}</p>
            <button className="main" data-testid="lab-next" onClick={() => go(1)}>
              Investigar
            </button>
          </>
        )}

        {(phase === 1 || phase === 2 || phase === 3) && material}
        {phase === 1 && (
          <button className="main" data-testid="lab-next" onClick={() => go(2)}>
            Plantear hipótesis
          </button>
        )}

        {phase === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (cause !== null && line !== null) setSay(lab.juzgarHipotesis(cause, line));
            }}
          >
            <fieldset>
              <legend>¿Qué causó la doble entrega?</legend>
              {shuffled(lab.CAUSAS.length).map((i) => (
                <label key={i}>
                  <input
                    type="radio"
                    name="causa"
                    data-testid={`lab-cause-${i}`}
                    checked={cause === i}
                    onChange={() => {
                      setCause(i);
                      setSay(null);
                    }}
                  />
                  {lab.CAUSAS[i][0]}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>¿Qué línea del registro lo prueba?</legend>
              {lab.LOG.map((l, i) => (
                <label key={i} className="mono">
                  <input
                    type="radio"
                    name="linea"
                    data-testid={`lab-line-${i}`}
                    checked={line === i}
                    onChange={() => {
                      setLine(i);
                      setSay(null);
                    }}
                  />
                  {l}
                </label>
              ))}
            </fieldset>
            {status(say)}
            {say?.ok ? (
              <button type="button" className="main" data-testid="lab-next" onClick={() => go(3)}>
                Arreglarlo
              </button>
            ) : (
              <button className="main" data-testid="lab-check" disabled={cause === null || line === null}>
                Comprobar
              </button>
            )}
          </form>
        )}

        {phase === 3 && (
          <>
            <p>{lab.CODIGO.task}</p>
            <pre className="ac-given" aria-label="Ya está escrito" tabIndex={0}>
              <Code code={lab.CODIGO.before!} lang="java" />
            </pre>
            <Editor
              value={code}
              lang="java"
              bad={verdict && !verdict.ok ? verdict.line : undefined}
              disabled={solved}
              onChange={(v) => {
                setCode(v);
                setVerdict(null);
              }}
              onRun={run}
              inputRef={() => {}}
            />
            {verdict && (
              <ul className="ac-lab-cases" aria-label="Casos">
                {verdict.lights.map((l) => (
                  <li key={l.label} className={l.on ? 'ok' : 'no'}>
                    {l.on ? 'Bien' : 'Falla'}: {l.label}
                  </li>
                ))}
              </ul>
            )}
            {status(verdict)}
            {solved ? (
              <button className="main" data-testid="lab-next" onClick={() => go(4)}>
                Llevarlo a producción
              </button>
            ) : (
              <button className="main" data-testid="lab-run" onClick={run}>
                Probar
              </button>
            )}
            {!solved && misses >= 3 && !shown && (
              <button data-testid="lab-show" onClick={() => setShown(true)}>
                Ver una solución
              </button>
            )}
            {shown && !solved && (
              <pre className="ac-given" aria-label="Una forma de hacerlo" tabIndex={0}>
                <Code code={lab.CODIGO.ref} lang="java" />
              </pre>
            )}
          </>
        )}

        {phase === 4 && (
          <>
            <p>{lab.PRODUCCION.task}</p>
            <div className="ac-options" role="group" aria-label="Opciones">
              {shuffled(lab.PRODUCCION.options.length).map((i) => (
                <button
                  key={i}
                  data-testid={`lab-option-${i}`}
                  disabled={say?.ok}
                  onClick={() =>
                    setSay(
                      i === lab.PRODUCCION.ok
                        ? { ok: true, say: lab.PRODUCCION.win }
                        : { ok: false, say: lab.PRODUCCION.options[i][1]! },
                    )
                  }
                >
                  {lab.PRODUCCION.options[i][0]}
                </button>
              ))}
            </div>
            {status(say)}
            {say?.ok && (
              <button className="main" data-testid="lab-next" onClick={() => go(5)}>
                Ver la retro
              </button>
            )}
          </>
        )}

        {phase === 5 && (
          <>
            <p data-testid="lab-result">
              Resuelto con {hints} de {lab.PISTAS.length} pistas
              {shown ? ' y con una solución vista: repítelo sin verla para comprobar que ya es tuyo.' : '.'}
            </p>
            <ul>
              {lab.RETRO.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </>
        )}

        {phase > 0 && phase < 4 && (
          <>
            {hints > 0 && (
              <ol className="ac-hints" aria-label="Pistas" aria-live="polite">
                {lab.PISTAS.slice(0, hints).map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ol>
            )}
            {hints < lab.PISTAS.length && (
              <button data-testid="lab-hint" onClick={() => setHints(hints + 1)}>
                Pista {hints + 1} de {lab.PISTAS.length}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
