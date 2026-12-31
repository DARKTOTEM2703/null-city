import { useCallback, useEffect, useRef, useState } from 'react';
import { playLight } from '../game/soundtrack';
import { DISTRICTS } from './levels';
import { FALLOS, FALLOS_PLACE } from './levels/fallos';
import { LevelPlayer } from './LevelPlayer';
import { Lab } from './lab/Lab';
import { CITY, across, addPlayed, loadFixed, loadPlayed, saveFixed, savePlayed, total } from './progress';
import { SESSION, dueNow, loadMarks, mark, saveMarks, taskFor, type Ref } from './review';
import type { District, Level } from './types';
import './academy.css';

const HEIGHTS = [7, 9, 6, 8, 10, 7, 9, 11, 8, 6, 12, 8, 7, 9, 8, 13, 9, 7, 10, 14];
/** Lo primero sin encender, siguiendo el orden de la ciudad. Lo del otro lado del río es opcional: se sugiere solo a quien ya está allá. */
export const nextUp = (played: Record<number, number[]>, river = false) => {
  for (const d of river ? DISTRICTS.slice(CITY) : DISTRICTS.slice(0, CITY))
    for (let i = 1; i <= d.levels.length; i++) if (!played[d.n]?.includes(i)) return { d: d.n, i };
  return null;
};

/** «La ciudad entera»: 20 distritos, seis niveles cada uno. Cada nivel jugado enciende un piso, y con la ciudad encendida amanece. */
export function Academy({
  playerId,
  onClose,
}: {
  playerId: string;

  onClose: () => void;
}) {
  const [played, setPlayed] = useState(() => loadPlayed(playerId)),
    [open, setOpen] = useState<{ d: number; i: number } | null>(null),
    [pick, setPick] = useState(() => nextUp(loadPlayed(playerId))?.d ?? 1),
    [party, setParty] = useState(0),
    [lab, setLab] = useState(false),
    // Fallas reales: null es la ciudad, -1 la lista y 0 a 6 la lección abierta. No enciende luces de la ciudad.
    [fault, setFault] = useState<number | null>(null),
    [fixed, setFixed] = useState(() => loadFixed(playerId));
  const fix = useCallback(
    (id: string) =>
      setFixed((old) => {
        const now = old.includes(id) ? old : [...old, id];
        saveFixed(playerId, now);
        return now;
      }),
    [playerId],
  );
  const [marks, setMarks] = useState(() => loadMarks(playerId)),
    [round, setRound] = useState<{ refs: Ref[]; at: number; level: Level } | null>(null),
    [rested, setRested] = useState(false);
  const due = dueNow(played, marks, Date.now()),
    now = round?.refs[round.at];
  const dialog = useRef<HTMLDialogElement>(null),
    go = useRef<HTMLButtonElement>(null);
  const lit = total(played),
    district = DISTRICTS[pick - 1],
    level = open && DISTRICTS[open.d - 1].levels[open.i - 1],
    next = nextUp(played, pick > CITY);
  // Un <dialog> modal deja lo de atrás inerte, encierra el foco y lo devuelve al cerrar.
  useEffect(() => {
    const el = dialog.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!open && !round && !lab && fault === null) go.current?.focus({ preventScroll: true });
  }, [open, round, lab, fault, pick]);
  const keep = useCallback(
    (r: Ref, misses: number) => {
      const m = mark(loadMarks(playerId), r, misses, Date.now());
      saveMarks(playerId, m);
      setMarks(m);
    },
    [playerId],
  );
  const deal = (refs: Ref[], at: number) => {
    const r = refs[at],
      l = DISTRICTS[r.d - 1].levels[r.i - 1];
    setRested(false);
    setRound({
      refs,
      at,
      level: { ...l, id: `repaso-${l.id}-${Date.now()}`, tasks: [l.tasks[taskFor(marks, r, l.tasks.length)]] },
    });
  };
  const win = useCallback(
    (misses: number) => {
      if (!open) return;
      keep(open, misses);
      const now = addPlayed(loadPlayed(playerId), open.d, open.i);
      savePlayed(playerId, now);
      setPlayed(now);
      if (now[open.d]?.length === 6 && played[open.d]?.length !== 6) setParty(open.d);
    },
    [open, playerId, played, keep],
  );
  const back = () => {
    setOpen(null);
    if (party) {
      setPick(party);
      for (let i = 0; i < 6; i++) playLight(i, i * 0.09);
    }
  };
  const forward = () => {
    if (!open || party) return back(); // al completar un distrito se vuelve a ver la ciudad
    const rest = [1, 2, 3, 4, 5, 6].filter((i) => !played[open.d]?.includes(i)),
      after = rest.find((i) => i > open.i) ?? rest[0];
    if (after) setOpen({ d: open.d, i: after });
    else if (open.i < 6) setOpen({ d: open.d, i: open.i + 1 });
    else back();
  };
  // Escape sube un paso, aunque el foco se haya perdido al cambiar de vista; y el juego de atrás no oye ninguna tecla.
  const up = useRef(() => {});
  up.current = () => {
    if (fault !== null) setFault(fault < 0 ? null : -1);
    else if (lab) setLab(false);
    else if (open) back();
    else if (round) setRound(null);
    else onClose();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) up.current();
      } else if (!dialog.current?.contains(e.target as Node)) e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const first = (d: District) => d.levels.findIndex((_, i) => !played[d.n]?.includes(i + 1));
  return (
    <dialog
      ref={dialog}
      className="ac"
      aria-label="La ciudad entera"
      data-testid="academy"
      style={{ '--dawn': lit / 120 } as React.CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        up.current();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header className="ac-head">
        {fault !== null ? (
          <button data-testid="ac-back" aria-label="Volver" onClick={() => up.current()}>
            ←<span>{fault < 0 ? ' Ciudad' : ' Lecciones'}</span>
          </button>
        ) : lab ? (
          <button data-testid="ac-back" aria-label="Volver a la ciudad" onClick={() => setLab(false)}>
            ←<span> Ciudad</span>
          </button>
        ) : round ? (
          <button data-testid="ac-back" aria-label="Volver a la ciudad" onClick={() => setRound(null)}>
            ←<span> Ciudad</span>
          </button>
        ) : open ? (
          <button data-testid="ac-back" aria-label="Volver a la ciudad" onClick={back}>
            ←<span> Ciudad</span>
          </button>
        ) : (
          <h2>La ciudad entera</h2>
        )}
        {fault !== null ? (
          <p>{fault < 0 ? FALLOS_PLACE.name : FALLOS[fault].name}</p>
        ) : lab ? (
          <p>El pedido que llegó dos veces</p>
        ) : round ? (
          <p data-testid="ac-round">
            Repaso <b>{round.at + 1}</b> de {round.refs.length}
          </p>
        ) : open ? (
          <nav aria-label={`Niveles de ${district.name}`}>
            <b>{DISTRICTS[open.d - 1].name}</b>
            {DISTRICTS[open.d - 1].levels.map((l, i) => (
              <button
                key={l.id}
                aria-current={open.i === i + 1 ? 'step' : undefined}
                className={played[open.d]?.includes(i + 1) ? 'lit' : undefined}
                aria-label={`Nivel ${i + 1}: ${l.name}`}
                onClick={() => setOpen({ d: open.d, i: i + 1 })}
              >
                {i + 1}
              </button>
            ))}
          </nav>
        ) : (
          <p data-testid="ac-count">
            <b>{lit}</b> de 120 luces encendidas
          </p>
        )}
        <button onClick={onClose} data-testid="ac-close">
          Cerrar
        </button>
      </header>
      {fault !== null && fault >= 0 ? (
        <LevelPlayer
          key={FALLOS[fault].id}
          district={FALLOS_PLACE}
          level={FALLOS[fault]}
          played={fixed.includes(FALLOS[fault].id)}
          onWin={() => fix(FALLOS[fault].id)}
          onNext={() => setFault(fault + 1 < FALLOS.length ? fault + 1 : -1)}
          onMap={() => setFault(-1)}
          last={fault + 1 === FALLOS.length}
        />
      ) : fault !== null ? (
        <section className="ac-lab" data-testid="ac-faults">
          <p>{FALLOS_PLACE.place}</p>
          <p>
            {fixed.length} de {FALLOS.length} reparadas en este equipo.
          </p>
          <ol>
            {FALLOS.map((l, i) => (
              <li key={l.id}>
                <button autoFocus={i === 0} data-testid={`ac-fault-${l.id}`} onClick={() => setFault(i)}>
                  {l.name}
                  {fixed.includes(l.id) && ' · reparada'}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : lab ? (
        <Lab />
      ) : round && now ? (
        <LevelPlayer
          key={round.level.id}
          review
          district={DISTRICTS[now.d - 1]}
          level={round.level}
          played
          onWin={(misses) => keep(now, misses)}
          onMap={() => setRound(null)}
          last={round.at + 1 === round.refs.length}
          onNext={() => {
            if (round.at + 1 < round.refs.length) deal(round.refs, round.at + 1);
            else {
              setRound(null);
              setRested(true);
            }
          }}
        />
      ) : open && level ? (
        <LevelPlayer
          key={level.id}
          district={DISTRICTS[open.d - 1]}
          level={level}
          played={Boolean(played[open.d]?.includes(open.i))}
          onWin={win}
          onNext={forward}
          onMap={back}
          last={Boolean(party) || (open.i === 6 && played[open.d]?.length === 6)}
        />
      ) : (
        <div className="ac-city">
          <div className="ac-sky" aria-hidden="true">
            <i />
          </div>
          <ol className="ac-skyline">
            {DISTRICTS.slice(0, CITY).map((d) => {
              const mine = played[d.n] ?? [],
                full = mine.length === 6;
              return (
                <li
                  key={d.n}
                  style={{ '--hue': d.hue, '--h': HEIGHTS[d.n - 1] } as React.CSSProperties}
                  className={`${full ? 'full' : ''} ${next?.d === d.n ? 'next' : ''} ${party === d.n ? 'party' : ''}`}
                >
                  <button
                    aria-pressed={pick === d.n}
                    data-testid={`ac-d${d.n}`}
                    aria-label={`${d.name}, ${d.topic}. ${mine.length} de 6 luces`}
                    onClick={() => {
                      setPick(d.n);
                      setParty(0);
                    }}
                  >
                    <span className="ac-tower" aria-hidden="true">
                      {[6, 5, 4, 3, 2, 1].map((f) => (
                        <i key={f} className={mine.includes(f) ? 'on' : undefined} />
                      ))}
                    </span>
                    <small>{d.n}</small>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="ac-river">
            <p>
              <b>Del otro lado del río.</b> React, para quien quiera seguir. {across(played)} de 12 luces.
            </p>
            <ol>
              {DISTRICTS.slice(CITY).map((d) => {
                const mine = played[d.n] ?? [];
                return (
                  <li key={d.n} style={{ '--hue': d.hue } as React.CSSProperties}>
                    <button
                      aria-pressed={pick === d.n}
                      data-testid={`ac-d${d.n}`}
                      aria-label={`${d.name}, ${d.topic}. ${mine.length} de 6 luces`}
                      onClick={() => {
                        setPick(d.n);
                        setParty(0);
                      }}
                    >
                      {d.name}
                      <span aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                          <i key={i} className={mine.includes(i) ? 'on' : undefined} />
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <section
            className="ac-info"
            style={{ '--hue': district.hue } as React.CSSProperties}
            aria-live="polite"
            data-testid="ac-info"
          >
            <div>
              <h3>
                {district.name}
                <small>{district.topic}</small>
              </h3>
              <p>
                {party === district.n
                  ? `${district.name} está encendido por completo. Se ve desde tu azotea.`
                  : lit === 120 && pick <= CITY
                    ? 'La ciudad entera está encendida. Amaneció.'
                    : district.place}
              </p>
              <button
                ref={go}
                className="main"
                data-testid="ac-go"
                onClick={() => {
                  const i = first(district);
                  setParty(0);
                  setOpen({ d: district.n, i: i < 0 ? 1 : i + 1 });
                }}
              >
                {first(district) < 0 ? 'Volver a jugarlo' : played[district.n] ? 'Seguir encendiendo' : 'Entrar'}
              </button>
              {due.length > 0 && (
                <button data-testid="ac-review" onClick={() => deal(due.slice(0, SESSION), 0)}>
                  Repasar {Math.min(due.length, SESSION) === 1 ? 'un reto' : `${Math.min(due.length, SESSION)} retos`}
                </button>
              )}
              <button data-testid="ac-lab" onClick={() => setLab(true)}>
                Laboratorio: pedido duplicado
              </button>
              <button data-testid="ac-fallos" onClick={() => setFault(-1)}>
                Fallas reales: 7 lecciones
              </button>
              {rested && (
                <p role="status" data-testid="ac-rested">
                  Repaso terminado. Lo que salió bien volverá más adelante; lo que costó, antes.
                </p>
              )}
              {party === district.n && next && (
                <button
                  data-testid="ac-following"
                  onClick={() => {
                    setPick(next.d);
                    setParty(0);
                  }}
                >
                  Ir a {DISTRICTS[next.d - 1].name}
                </button>
              )}
            </div>
            <ol>
              {district.levels.map((l, i) => (
                <li key={l.id}>
                  <button
                    className={played[district.n]?.includes(i + 1) ? 'lit' : undefined}
                    data-testid={`ac-l${i + 1}`}
                    onClick={() => {
                      setParty(0);
                      setOpen({ d: district.n, i: i + 1 });
                    }}
                  >
                    <i aria-hidden="true" />
                    {l.name}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </dialog>
  );
}
