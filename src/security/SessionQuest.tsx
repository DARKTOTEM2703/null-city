import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import petSheet from '../assets/nullcity-pet.png';
import { API_BASE } from '../api';
import { playCue } from '../game/soundtrack';
import { learn, loadLearned, syncNotes } from '../datavault/notes';
import { recordAttempt, saveNarrative } from '../datavault/progress';
import { demoSql, explainError, fillSql } from '../datavault/quest';
import { SandboxTimeout, SqlSandbox } from '../datavault/sandboxClient';
import type { Row } from '../labs/sqlChallenges';
import type { Guide } from '../story/chapter1';
import { HOME_STAGE, type Stage } from './stage';
import {
  checkRows,
  decodeShared,
  encodeShared,
  litRows,
  rotate,
  type DoorStop,
  type DoorStep,
  type Lit,
  type Option,
} from './stop';
import '../datavault/quest.css';
import './session.css';

export type DoorView = {
  looked: number[];
  closed: number[];
  lit: Map<number, Lit> | null;
  /** En rojo: por ahí pasa quien no debe. */ red: number[];
  name: (id: number) => string;
  /** Lo que hace E en cada puerta. */ verb: (id: number) => string;
  /** Sin esto son las puertas de casa. */ stage?: Stage;
};
type Props = {
  stop: DoorStop;
  playerId: string;
  token: string;
  roleSlot: 'owner' | 'guest';
  peerConnected: boolean;
  event: { action: string; playerId: string; sequence: number; data?: string } | null;
  onSend: (action: string, data?: string) => void;
  onView: (view: DoorView) => void;
  onGuide: (guide: Guide) => void;
  onConsole: (open: boolean) => void;
  onSuccess: () => void;
  onDone: () => void;
  /** Interacciones que llegan del mundo: 'session-3' o la computadora. */
  zone: MutableRefObject<((name: string) => void) | null>;
};
const NOTEBOOK = `${API_BASE}/api/notebook`;
const PHASES = ['Mira', 'Completa', 'Te toca'] as const;
const MINE = 2;
const TOGETHER = 'Lo resolvieron entre los dos. ';
const roomForNotes = () => !matchMedia('(max-width: 1099px), (max-height: 520px)').matches;
type Reply = { tone: 'miss' | 'win'; text: string } | null;

/** Motor de las paradas que se juegan en casa con puertas y la computadora. El contenido llega en «stop». */
export function SessionQuest({
  stop,
  playerId,
  token,
  roleSlot,
  peerConnected,
  event,
  onSend,
  onView,
  onGuide,
  onConsole,
  onSuccess,
  onDone,
  zone,
}: Props) {
  const saved = useMemo(() => stop.load(playerId), [stop, playerId]);
  const steps = useMemo(() => stop.steps(roleSlot), [stop, roleSlot]);
  const [looked, setLooked] = useState(saved?.looked ?? []);
  const [index, setIndex] = useState(saved?.step ?? 0);
  const step = steps[index];
  const stage = stop.stage ?? HOME_STAGE,
    desk = stage.desk;
  const lesson = step.kind === 'sql' ? step.lesson : undefined;
  const [phase, setPhase] = useState<number>(lesson ? 0 : MINE);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<{ id: number; line: string } | null>(null);
  const [blank, setBlank] = useState('');
  const [sql, setSql] = useState('');
  const [lit, setLit] = useState<Map<number, Lit> | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [effect, setEffect] = useState('');
  /** En un paso de puertas puede haber más de una prueba. */
  const [tryAt, setTryAt] = useState(0);
  const [missed, setMissed] = useState(false);
  const [turn, setTurn] = useState(0);
  const [reply, setReply] = useState<Reply>(null);
  const [hints, setHints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [solved, setSolved] = useState(false);
  const [notes, setNotes] = useState(roomForNotes);
  const [learned, setLearned] = useState(() => loadLearned(playerId));
  const [offline, setOffline] = useState(false);
  const box = useRef<SqlSandbox | null>(null);
  const focus = useRef<HTMLElement | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const { need } = stop.look;
  const ready = looked.length >= need;
  const { closed, red } = useMemo(
    () => stop.scene({ step, index, looked, solved, writing: phase === MINE, effect, tryAt }),
    [stop, step, index, looked, solved, phase, effect, tryAt],
  );
  const labels = stop.columns
    .map((c) => c.code)
    .join(', ')
    .replace(/, ([^,]*)$/, ' y $1');
  const explain = (error: string) => explainError(error, labels, stop.table);
  const note = stop.note;

  useEffect(
    () => () => {
      box.current?.dispose();
      box.current = null;
    },
    [],
  );
  useEffect(() => stop.save(playerId, { looked, step: index }), [stop, playerId, looked, index]);
  useEffect(
    () =>
      onView({
        looked,
        closed,
        lit,
        red,
        name: stop.name,
        verb: () => (step.kind === 'door' ? step.verb : stop.look.verb),
        stage,
      }),
    [stop, stage, looked, closed, lit, red, step, onView],
  );
  useEffect(() => onConsole(open), [open, onConsole]);
  useEffect(() => {
    const closest = stop.rows.find((s) => !looked.includes(s.id));
    if (!ready)
      onGuide({
        objective: `${stop.look.objective} (${looked.length} de ${need})`,
        hint: stop.look.hint,
        target: `session-${closest?.id ?? 1}`,
      });
    else if (step.kind === 'door')
      onGuide({
        objective: step.tries[tryAt].objective,
        hint: step.tries[tryAt].hint,
        target: step.tries[tryAt].quiet && !missed ? '' : `session-${step.tries[tryAt].target}`,
      });
    else onGuide({ objective: index ? desk.back : stop.look.first, hint: desk.hint, target: desk.zone });
  }, [stop, desk, need, looked, ready, index, step, tryAt, missed, onGuide]);
  // Antes de pintar: si el botón ya se ve, Enter ya funciona.
  useLayoutEffect(() => {
    if (!open) return;
    const to = solved ? next.current : focus.current;
    to?.focus();
    if (to instanceof HTMLTextAreaElement) to.setSelectionRange(to.value.length, to.value.length);
  }, [open, solved, index, phase]);
  useEffect(() => {
    void syncNotes(playerId, NOTEBOOK, token, steps, note).then((ok) => setOffline(!ok));
  }, [playerId, token, steps, note]);

  const goTo = (nextIndex: number, nextPhase: number) => {
    setIndex(nextIndex);
    setPhase(nextPhase);
    setSolved(false);
    setReply(null);
    setHints(0);
    setLit(null);
    setBlank('');
    setTried([]);
    setEffect('');
    setTryAt(0);
    setMissed(false);
    setTurn(0);
  };
  const win = (answer: string) => {
    setLearned(learn(playerId, step.id, answer));
    void syncNotes(playerId, NOTEBOOK, token, steps, note).then((ok) => setOffline(!ok));
    onSuccess();
  };
  const attempt = (passed: boolean, total: number) =>
    recordAttempt(playerId, {
      missionId: stop.mission,
      kind: step.kind === 'sql' && step.own ? 'individual' : 'guided',
      challenge: step.id,
      passed,
      datasetsPassed: passed ? total : 0,
      datasetsTotal: total,
    });

  const share = (k: string, a: string, t?: number) => {
    if (peerConnected) onSend('vault-query', encodeShared({ s: stop.id, k, a, t }));
  };
  const finish = () => {
    saveNarrative(playerId, stop.mission, 'done');
    stop.save(playerId, null);
    onDone();
  };
  /** Una prueba del piso superada, por mí o por mi pareja. */
  const passTry = (id: number, together: boolean) => {
    if (step.kind !== 'door') return;
    const extra = together ? TOGETHER : '';
    setMissed(false);
    if (tryAt + 1 < step.tries.length) {
      setTryAt(tryAt + 1);
      return setCard({ id, line: extra + step.tries[tryAt].line });
    }
    win(step.win);
    if (!steps[index + 1]) return finish();
    goTo(index + 1, MINE);
    setCard({ id, line: extra + step.win });
  };

  zone.current = (name) => {
    if (!name.startsWith('session-')) {
      setCard(null);
      if (!ready) setCard({ id: 0, line: stop.look.early });
      else if (step.kind === 'door') setCard({ id: 0, line: step.away });
      else setOpen(true);
      return;
    }
    if (open) return;
    playCue(stage.prop === 'trace' ? 'step' : stage.prop === 'drone' ? 'paper' : 'door');
    const id = Number(name.slice(8));
    // Va la lista completa: si un aviso se pierde, el siguiente lo corrige.
    if (!looked.includes(id)) share('look', [...looked, id].join());
    setLooked((l) => (l.includes(id) ? l : [...l, id]));
    if (step.kind === 'door' && ready) {
      const now = step.tries[tryAt];
      if (!now.ids.includes(id)) {
        setMissed(true);
        return setCard({ id, line: typeof now.wrong === 'string' ? now.wrong : now.wrong(id) });
      }
      share(step.id, String(id), tryAt);
      return passTry(id, false);
    }
    setCard({ id, line: stop.look.line(id, closed.includes(id)) });
  };

  /** La pregunta completa: en un formulario solo se escribe el hueco. */
  const full = step.kind === 'sql' && step.form ? `${step.form.before}${sql}${step.form.after}` : sql;
  const setup = useMemo(() => stop.setup(index), [stop, index]);
  const run = (text: string) => (box.current ??= new SqlSandbox()).run(setup, text);

  /** Ejemplo y hueco: se ejecutan de verdad y encienden las puertas, pero no cuentan como intento. */
  const practice = async () => {
    if (busy || solved || !lesson || (phase === 1 && !blank.trim())) return;
    setBusy(true);
    try {
      const want = await run(phase ? fillSql(lesson) : demoSql(lesson));
      if (!want.ok) throw new Error(want.error);
      const got = phase ? await run(fillSql(lesson, blank)) : want;
      if (!got.ok) {
        setLit(null);
        setReply({ tone: 'miss', text: explain(got.error) });
        return;
      }
      setLit(litRows(stop.rows, got.rows));
      const why = phase ? checkRows(stop.rows, got.rows, want.rows, lesson.fill.strict, stage.noun) : null;
      setReply(why ? { tone: 'miss', text: why } : { tone: 'win', text: phase ? lesson.fill.win : lesson.demo.saw });
      if (!why) setSolved(true);
    } catch {
      setReply({ tone: 'miss', text: 'La pantalla parpadeó. Vuelve a intentarlo.' });
    } finally {
      setBusy(false);
    }
  };

  const judge = async (rows: Row[], text = full) => {
    if (step.kind !== 'sql') return null;
    const want = await run(step.reference);
    if (!want.ok) throw new Error(want.error);
    const why = checkRows(stop.rows, rows, want.rows, true, stage.noun);
    if (why) return why;
    const seed = 1000 + (Date.now() % 9973);
    const out = await box.current!.validate(
      [0, 1, 2].map((n) => ({ id: `cuenta-${n}`, sql: stop.make(seed + n) })),
      text,
      step.reference,
    );
    return out.verdicts.every((v) => v.ok) ? null : stop.copied;
  };
  const submit = async () => {
    if (busy || solved || step.kind !== 'sql' || !sql.trim()) return;
    setBusy(true);
    try {
      const res = await run(full);
      if (!res.ok) {
        setLit(null);
        setReply({ tone: 'miss', text: explain(res.error) });
        attempt(false, 1);
        return;
      }
      setLit(litRows(stop.rows, res.rows));
      const why = await judge(res.rows);
      attempt(!why, 4);
      if (why) return setReply({ tone: 'miss', text: why });
      setSolved(true);
      setReply({ tone: 'win', text: step.win });
      win(full);
      if (!step.own) share(step.id, sql);
    } catch (e) {
      setReply({
        tone: 'miss',
        text: e instanceof SandboxTimeout ? explain(e.message) : 'La pantalla parpadeó. Vuelve a preguntar.',
      });
    } finally {
      setBusy(false);
    }
  };
  const choose = (o: Option) => {
    if (solved) return;
    attempt(Boolean(o.ok), 1);
    setEffect(o.effect ?? '');
    if (!o.ok) {
      setTried((t) => [...t, o.text]);
      return setReply({ tone: 'miss', text: o.reply });
    }
    setSolved(true);
    setReply({ tone: 'win', text: step.win });
    win(o.text);
    share(step.id, o.text);
  };
  /** Al volver a girar se quita el aviso anterior: ya no habla de lo que se ve. */
  const spin = (n: number) => {
    playCue('tick');
    setReply(null);
    setTurn(n);
  };
  const turnDone = () => {
    if (solved || step.kind !== 'dial') return;
    const ok = rotate(step.plain, step.shift + turn) === step.plain;
    attempt(ok, 1);
    if (!ok) return setReply({ tone: 'miss', text: step.wrong });
    setSolved(true);
    setReply({ tone: 'win', text: step.win });
    win(step.plain);
    share(step.id, step.plain);
  };
  // Lo que resuelve la pareja en la misma parte también sirve aquí, después de comprobarlo. La pregunta propia y los ejemplos, no.
  const heard = useRef<number | null>(event?.sequence ?? null);
  useEffect(() => {
    if (!event || heard.current === event.sequence || event.playerId === playerId || event.action !== 'vault-query')
      return;
    const m = decodeShared(event.data);
    if (busy && m?.s === stop.id && m.k === step.id) return; // se atiende al terminar lo que está en curso
    heard.current = event.sequence;
    if (!m || m.s !== stop.id) return;
    if (m.k === 'look') {
      const ids = m.a
        .split(',')
        .map(Number)
        .filter((id) => stop.rows.some((r) => r.id === id));
      setLooked((l) => (ids.every((id) => l.includes(id)) ? l : [...new Set([...l, ...ids])]));
      return;
    }
    if (!ready || m.k !== step.id || solved || phase !== MINE) return;
    if (step.kind === 'door') {
      if (m.t === tryAt && step.tries[tryAt].ids.includes(Number(m.a))) passTry(Number(m.a), true);
      return;
    }
    const accept = (answer: string) => {
      setSolved(true);
      setReply({ tone: 'win', text: TOGETHER + step.win });
      win(answer);
    };
    if (step.kind === 'choice') {
      if (step.options.some((o) => o.ok && o.text === m.a)) accept(m.a);
      return;
    }
    if (step.kind === 'dial') {
      if (m.a === step.plain) {
        setTurn((26 - step.shift) % 26);
        accept(m.a);
      }
      return;
    }
    if (step.own) return;
    const text = step.form ? `${step.form.before}${m.a}${step.form.after}` : m.a;
    setBusy(true);
    void (async () => {
      // En un equipo lento la comprobación puede pasarse de tiempo: se intenta otra vez antes de rendirse.
      for (let left = 2; left >= 0; left--)
        try {
          const res = await run(text);
          if (res.ok && !(await judge(res.rows, text))) {
            setSql(m.a);
            setLit(litRows(stop.rows, res.rows));
            accept(text);
          }
          return;
        } catch {
          /* si no se pudo, la pregunta sigue disponible para resolverla aquí */
        }
    })().finally(() => setBusy(false));
  });
  const advance = () => {
    if (phase < MINE) return goTo(index, phase + 1);
    const after = steps[index + 1];
    if (!after) return finish();
    setSql('');
    goTo(index + 1, after.kind === 'sql' && after.lesson ? 0 : MINE);
    if (after.kind === 'door') setOpen(false);
  };

  const seen = stop.rows.find((s) => s.id === card?.id);
  // Tras una puerta con cerradura no se enseña lo de adentro.
  const inside = seen && !(stop.secret && closed.includes(seen.id));
  const line = !lesson || phase === MINE ? step.say : phase ? lesson.fill.say : lesson.demo.say;
  const nextLabel =
    phase === 0
      ? 'Ahora complétala'
      : phase === 1
        ? 'Ahora yo'
        : !steps[index + 1]
          ? 'Terminar'
          : steps[index + 1].kind === 'door'
            ? (steps[index + 1] as DoorStep).go
            : 'Seguir';
  const go = (
    <button key="next" ref={next} type="button" className="quest-ask" data-testid="session-next" onClick={advance}>
      {nextLabel}
    </button>
  );
  // Cerrar la puerta ocurre en el piso, no en la pantalla: por eso no cuenta como pregunta.
  const screens = steps.filter((s) => s.kind !== 'door');
  return (
    <>
      {card && !open && (
        <aside className="quest-card" data-testid="session-card" aria-live="polite">
          {seen && <strong>{stop.name(seen.id)}</strong>}
          {inside && (
            <dl>
              {stop.columns
                .filter((c) => c.code !== stop.title)
                .map((c) => (
                  <div key={c.code}>
                    <dt>{c.code}</dt>
                    <dd>{seen[c.code]}</dd>
                  </div>
                ))}
            </dl>
          )}
          <p>{card.line}</p>
        </aside>
      )}
      {open && step.kind !== 'door' && (
        <section
          className="quest-console"
          role="dialog"
          aria-label={desk.label}
          data-testid="session-console"
          data-step={step.id}
          data-phase={phase}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              setOpen(false);
            }
          }}
        >
          <span className="quest-bit" style={{ backgroundImage: `url(${petSheet})` }} aria-hidden="true" />
          <div className="quest-talk">
            <div className="quest-steps">
              <span>
                Parte {screens.indexOf(step) + 1} de {screens.length}
              </span>
              {lesson && (
                <ol>
                  {PHASES.map((name, i) => (
                    <li key={name} aria-current={i === phase ? 'step' : undefined}>
                      {name}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <p className={`quest-say ${reply?.tone ?? 'say'}`} role="status" data-testid="session-say">
              {reply?.text ?? line}
            </p>
            {step.kind === 'sql' && phase === MINE && !solved && <p className="quest-task">{step.task}</p>}
            {phase === 1 && reply?.tone === 'miss' && <p className="quest-task">{line}</p>}
            {step.kind === 'choice' && step.message && !solved && (
              <blockquote className="session-message">{step.message}</blockquote>
            )}
            {step.kind === 'sql' && hints > 0 && !solved && (
              <p className="quest-hint" data-testid="session-hint">
                {step.hints[hints - 1]}
              </p>
            )}
          </div>
          {step.kind === 'choice' ? (
            <div className="quest-form">
              {solved ? (
                go
              ) : (
                <div className="session-options" role="group" aria-label="Qué haces">
                  {step.options.map((o, i) => (
                    <button
                      key={o.text}
                      ref={
                        i
                          ? undefined
                          : (el) => {
                              focus.current = el;
                            }
                      }
                      type="button"
                      data-testid={`session-option-${i}`}
                      className={tried.includes(o.text) ? 'tried' : ''}
                      onClick={() => choose(o)}
                    >
                      {o.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step.kind === 'dial' ? (
            <form
              className="quest-form session-dial"
              onSubmit={(e) => {
                e.preventDefault();
                turnDone();
              }}
            >
              <output data-testid="session-dial-text">{rotate(step.plain, step.shift + turn)}</output>
              {solved ? (
                go
              ) : (
                <>
                  <button type="button" aria-label="Una vuelta atrás" onClick={() => spin((turn + 25) % 26)}>
                    −
                  </button>
                  <input
                    ref={(el) => {
                      focus.current = el;
                    }}
                    type="range"
                    min={0}
                    max={25}
                    value={turn}
                    aria-label="Girar la rueda"
                    aria-valuetext={rotate(step.plain, step.shift + turn)}
                    data-testid="session-dial"
                    onChange={(e) => spin(Number(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        turnDone();
                      }
                    }}
                  />
                  <button type="button" aria-label="Una vuelta adelante" onClick={() => spin((turn + 1) % 26)}>
                    +
                  </button>
                  <button type="submit" className="quest-ask">
                    Ya se lee
                  </button>
                </>
              )}
            </form>
          ) : lesson && phase === 0 ? (
            <div className="quest-form">
              <dl className="quest-parts">
                {lesson.demo.parts.map((p) => (
                  <div key={p.code}>
                    <dt>{p.code}</dt>
                    <dd>{p.means}</dd>
                  </div>
                ))}
              </dl>
              {solved ? (
                go
              ) : (
                <button
                  key="show"
                  ref={(el) => {
                    focus.current = el;
                  }}
                  type="button"
                  className="quest-ask"
                  data-testid="session-show"
                  disabled={busy}
                  onClick={() => void practice()}
                >
                  {busy ? 'Pensando…' : 'Ver qué contesta'}
                </button>
              )}
            </div>
          ) : lesson && phase === 1 ? (
            <form
              className="quest-form"
              onSubmit={(e) => {
                e.preventDefault();
                void practice();
              }}
            >
              <p className="quest-fill">
                {lesson.fill.before}
                {solved ? (
                  <b>{blank}</b>
                ) : (
                  <input
                    ref={(el) => {
                      focus.current = el;
                    }}
                    aria-label="Lo que falta"
                    data-testid="session-blank"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                    maxLength={60}
                    value={blank}
                    onChange={(e) => setBlank(e.target.value)}
                  />
                )}
                {lesson.fill.after}
              </p>
              {solved ? (
                go
              ) : (
                <button key="try" type="submit" className="quest-ask" disabled={busy || !blank.trim()}>
                  {busy ? 'Pensando…' : 'Probar'}
                </button>
              )}
            </form>
          ) : (
            <form
              className="quest-form"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {solved ? (
                <p className="quest-done">{full}</p>
              ) : step.kind === 'sql' && step.form ? (
                <p className="quest-fill">
                  {step.form.before.slice(0, -1)}
                  <span className="session-hole">
                    {step.form.before.slice(-1)}
                    <input
                      ref={(el) => {
                        focus.current = el;
                      }}
                      aria-label="Lo que escribes en el formulario"
                      data-testid="session-form"
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      maxLength={80}
                      value={sql}
                      onChange={(e) => setSql(e.target.value)}
                    />
                    {step.form.after}
                  </span>
                </p>
              ) : (
                <textarea
                  ref={(el) => {
                    focus.current = el;
                  }}
                  rows={2}
                  aria-label="Tu pregunta en SQL"
                  data-testid="session-sql"
                  placeholder={`SELECT … FROM ${stop.table} …`}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={sql}
                  onChange={(e) => setSql(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void submit();
                    }
                  }}
                />
              )}
              {solved ? (
                go
              ) : (
                <button key="ask" type="submit" className="quest-ask" disabled={busy || !sql.trim()}>
                  {busy ? 'Pensando…' : 'Preguntar'}
                </button>
              )}
            </form>
          )}
          <footer>
            {lesson && phase === MINE && !solved && (
              <span className="quest-model">
                Ejemplo: <code>{demoSql(lesson)}</code>
              </span>
            )}
            {peerConnected && step.kind === 'choice' && !solved && (
              <span>Antes de elegir, comenten qué haría cada quien.</span>
            )}
            <i />
            {step.kind === 'sql' && phase === MINE && !solved && hints < step.hints.length && (
              <button type="button" data-testid="session-more" onClick={() => setHints(hints + 1)}>
                {hints ? 'Otra pista' : 'Pista'}
              </button>
            )}
            {lesson && phase === MINE && !solved && (
              <button type="button" onClick={() => goTo(index, 0)}>
                Repetir el ejemplo
              </button>
            )}
            {phase < MINE && (
              <button type="button" data-testid="session-skip" onClick={() => goTo(index, MINE)}>
                Ya lo sé
              </button>
            )}
            <button type="button" aria-expanded={notes} onClick={() => setNotes(!notes)}>
              Bitácora
            </button>
            <button type="button" data-testid="session-close" onClick={() => setOpen(false)}>
              Alejarse
            </button>
          </footer>
        </section>
      )}
      {open && notes && (
        <aside className="quest-notes" aria-label="Tu bitácora" data-testid="session-notes">
          <button type="button" onClick={() => setNotes(false)}>
            Cerrar
          </button>
          <h3>Tu bitácora</h3>
          <p>
            {offline
              ? 'No se pudo guardar en tu cuenta. Sigue aquí, en este navegador.'
              : 'Se llena sola mientras avanzas.'}
          </p>
          <section>
            <h4>{stop.legend}</h4>
            <dl>
              {stop.columns.map((l) => (
                <div key={l.code}>
                  <dt>{l.code}</dt>
                  <dd>{l.means}</dd>
                </div>
              ))}
            </dl>
          </section>
          {steps
            .slice(0, index + 1)
            .filter((s) => learned[s.id] && (s !== step || solved))
            .reverse()
            .map((s) => (
              <section key={s.id}>
                <h4>{s.topic}</h4>
                {s.note.map((n) => (
                  <p key={n}>{n}</p>
                ))}
                {s.kind === 'sql' && (
                  <p className="quest-mine">
                    Lo que funcionó: <code>{learned[s.id].sql}</code>
                  </p>
                )}
              </section>
            ))}
        </aside>
      )}
    </>
  );
}
