import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import petSheet from '../assets/nullcity-pet.png';
import { API_BASE } from '../api';
import { learn, loadLearned, syncNotes } from '../datavault/notes';
import { recordAttempt, saveNarrative } from '../datavault/progress';
import { demoSql, explainError, fillSql } from '../datavault/quest';
import { SandboxTimeout, SqlSandbox } from '../datavault/sandboxClient';
import type { Row } from '../labs/sqlChallenges';
import type { Guide } from '../story/chapter1';
import { COLUMNS, INTRUDER, MISSION, SESSIONS, checkDoors, litDoors, loadSession, makeSessions, saveSession, sessionNote, sessionsSql, stepsFor, type Lit, type Option } from './session';
import '../datavault/quest.css';
import './session.css';

export type DoorView = { looked: number[]; closed: number[]; lit: Map<number, Lit> | null; alarm: boolean; /** Puertas que E cierra; las demás solo se miran. */ closing: number[] };
type Props = {
  playerId: string;
  token: string;
  roleSlot: 'owner' | 'guest';
  peerConnected: boolean;
  onView: (view: DoorView) => void;
  onGuide: (guide: Guide) => void;
  onConsole: (open: boolean) => void;
  onSuccess: () => void;
  onDone: () => void;
  /** Interacciones que llegan del mundo: 'session-3' o la computadora. */
  zone: MutableRefObject<((name: string) => void) | null>;
};
const NEED = 3;
const EVERY = SESSIONS.map((s) => s.id);
const NOTEBOOK = `${API_BASE}/api/notebook`;
const PHASES = ['Mira', 'Completa', 'Te toca'] as const;
const MINE = 2;
const LABELS = COLUMNS.map((c) => c.code).join(', ').replace(/, ([^,]*)$/, ' y $1');
const explain = (error: string) => explainError(error, LABELS, 'sessions');
const roomForNotes = () => !matchMedia('(max-width: 1099px), (max-height: 520px)').matches;
type Reply = { tone: 'miss' | 'win'; text: string } | null;

export function SessionQuest({ playerId, token, roleSlot, peerConnected, onView, onGuide, onConsole, onSuccess, onDone, zone }: Props) {
  const saved = useMemo(() => loadSession(playerId), [playerId]);
  const steps = useMemo(() => stepsFor(roleSlot), [roleSlot]);
  const doorAt = steps.findIndex((s) => s.kind === 'door');
  const [looked, setLooked] = useState(saved?.looked ?? []);
  const [index, setIndex] = useState(saved?.step ?? 0);
  const step = steps[index];
  const lesson = step.kind === 'sql' ? step.lesson : undefined;
  const [phase, setPhase] = useState<number>(lesson ? 0 : MINE);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<{ id: number; line: string } | null>(null);
  const [blank, setBlank] = useState('');
  const [sql, setSql] = useState('');
  const [lit, setLit] = useState<Map<number, Lit> | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [fooled, setFooled] = useState(false);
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
  const ready = looked.length >= NEED;
  const intruderOut = index > doorAt;
  const expired = step.kind === 'sql' && step.own && solved;
  const closed = useMemo(() => (expired ? SESSIONS.filter((s) => s.days_open > 7).map((s) => s.id) : intruderOut && !fooled ? [INTRUDER] : []), [expired, intruderOut, fooled]);
  // Una vez encontrada, la puerta del intruso queda en rojo hasta cerrarla.
  const alarm = fooled || (!intruderOut && (index > 0 || (solved && phase === MINE)));

  useEffect(() => () => { box.current?.dispose(); box.current = null; }, []);
  useEffect(() => saveSession(playerId, { looked, step: index }), [playerId, looked, index]);
  useEffect(() => onView({ looked, closed, lit, alarm, closing: step.kind === 'door' ? EVERY : [] }), [looked, closed, lit, alarm, step, onView]);
  useEffect(() => onConsole(open), [open, onConsole]);
  useEffect(() => {
    const closest = SESSIONS.find((s) => !looked.includes(s.id));
    if (!ready) onGuide({ objective: `Mira ${NEED} puertas (${looked.length} de ${NEED})`, hint: 'Acércate a una y pulsa E. Cada una es una sesión abierta a tu nombre.', target: `session-${closest?.id ?? 1}` });
    else if (step.kind === 'door') onGuide({ objective: step.objective, hint: 'Es la que está en rojo. Acércate y pulsa E.', target: `session-${INTRUDER}` });
    else onGuide({ objective: index ? 'Vuelve a tu computadora' : 'Pregunta en tu computadora quién entró', hint: 'Está en el escritorio, arriba. Acércate y pulsa E.', target: 'computer-ada' });
  }, [looked, ready, index, step, onGuide]);
  // Antes de pintar: si el botón ya se ve, Enter ya funciona.
  useLayoutEffect(() => {
    if (!open) return;
    const to = solved ? next.current : focus.current;
    to?.focus();
    if (to instanceof HTMLTextAreaElement) to.setSelectionRange(to.value.length, to.value.length);
  }, [open, solved, index, phase]);
  useEffect(() => { void syncNotes(playerId, NOTEBOOK, token, steps, sessionNote).then((ok) => setOffline(!ok)); }, [playerId, token, steps]);

  const goTo = (nextIndex: number, nextPhase: number) => {
    setIndex(nextIndex);
    setPhase(nextPhase);
    setSolved(false);
    setReply(null);
    setHints(0);
    setLit(null);
    setBlank('');
    setTried([]);
    setFooled(false);
  };
  const win = (answer: string) => {
    setLearned(learn(playerId, step.id, answer));
    void syncNotes(playerId, NOTEBOOK, token, steps, sessionNote).then((ok) => setOffline(!ok));
    onSuccess();
  };
  const attempt = (passed: boolean, total: number) =>
    recordAttempt(playerId, { missionId: MISSION, kind: step.kind === 'sql' && step.own ? 'individual' : 'guided', challenge: step.id, passed, datasetsPassed: passed ? total : 0, datasetsTotal: total });

  zone.current = (name) => {
    if (!name.startsWith('session-')) {
      setCard(null);
      if (!ready) setCard({ id: 0, line: `Primero mira ${NEED} puertas del piso.` });
      else if (step.kind === 'door') setCard({ id: 0, line: 'Desde aquí no. Ve a la puerta roja y ciérrala.' });
      else setOpen(true);
      return;
    }
    if (open) return;
    const id = Number(name.slice(8));
    setLooked((l) => (l.includes(id) ? l : [...l, id]));
    if (step.kind === 'door' && ready) {
      if (id !== INTRUDER) return setCard({ id, line: 'Esa la abriste tú y no la usó nadie más. Busca la roja.' });
      win(step.win);
      goTo(index + 1, MINE);
      return setCard({ id, line: step.win });
    }
    setCard({ id, line: closed.includes(id) ? 'Está cerrada.' : 'Sigue abierta.' });
  };

  const setup = useMemo(() => sessionsSql(SESSIONS.filter((s) => !intruderOut || s.id !== INTRUDER)), [intruderOut]);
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
      setLit(litDoors(got.rows));
      const why = phase ? checkDoors(got.rows, want.rows, lesson.fill.strict) : null;
      setReply(why ? { tone: 'miss', text: why } : { tone: 'win', text: phase ? lesson.fill.win : lesson.demo.saw });
      if (!why) setSolved(true);
    } catch {
      setReply({ tone: 'miss', text: 'La pantalla parpadeó. Vuelve a intentarlo.' });
    } finally {
      setBusy(false);
    }
  };

  const judge = async (rows: Row[]) => {
    if (step.kind !== 'sql') return null;
    const want = await run(step.reference);
    if (!want.ok) throw new Error(want.error);
    const why = checkDoors(rows, want.rows, true);
    if (why) return why;
    const seed = 1000 + (Date.now() % 9973);
    const out = await box.current!.validate([0, 1, 2].map((n) => ({ id: `cuenta-${n}`, sql: sessionsSql(makeSessions(seed + n)) })), sql, step.reference);
    return out.verdicts.every((v) => v.ok) ? null : 'Con estas puertas sale, pero en otra cuenta ya no serviría. Escribe la condición exacta, no los nombres.';
  };
  const submit = async () => {
    if (busy || solved || step.kind !== 'sql' || !sql.trim()) return;
    setBusy(true);
    try {
      const res = await run(sql);
      if (!res.ok) {
        setLit(null);
        setReply({ tone: 'miss', text: explain(res.error) });
        attempt(false, 1);
        return;
      }
      setLit(litDoors(res.rows));
      const why = await judge(res.rows);
      attempt(!why, 4);
      if (why) return setReply({ tone: 'miss', text: why });
      setSolved(true);
      setReply({ tone: 'win', text: step.win });
      win(sql);
    } catch (e) {
      setReply({ tone: 'miss', text: e instanceof SandboxTimeout ? explain(e.message) : 'La pantalla parpadeó. Vuelve a preguntar.' });
    } finally {
      setBusy(false);
    }
  };
  const choose = (o: Option) => {
    if (solved) return;
    attempt(Boolean(o.ok), 1);
    setFooled(Boolean(o.fooled));
    if (!o.ok) {
      setTried((t) => [...t, o.text]);
      return setReply({ tone: 'miss', text: o.reply });
    }
    setSolved(true);
    setReply({ tone: 'win', text: step.win });
    win(o.text);
  };
  const advance = () => {
    if (phase < MINE) return goTo(index, phase + 1);
    const after = steps[index + 1];
    if (!after) {
      saveNarrative(playerId, MISSION, 'done');
      saveSession(playerId, null);
      return onDone();
    }
    setSql('');
    goTo(index + 1, MINE);
    if (after.kind === 'door') setOpen(false);
  };

  const session = SESSIONS.find((s) => s.id === card?.id);
  const line = !lesson || phase === MINE ? step.say : phase ? lesson.fill.say : lesson.demo.say;
  const nextLabel = phase === 0 ? 'Ahora complétala' : phase === 1 ? 'Ahora yo' : !steps[index + 1] ? 'Terminar' : steps[index + 1].kind === 'door' ? 'Ir a cerrarla' : 'Seguir';
  const go = <button key="next" ref={next} type="button" className="quest-ask" data-testid="session-next" onClick={advance}>{nextLabel}</button>;
  // Cerrar la puerta ocurre en el piso, no en la pantalla: por eso no cuenta como pregunta.
  const screens = steps.filter((s) => s.kind !== 'door');
  return (
    <>
      {card && !open && (
        <aside className="quest-card" data-testid="session-card" aria-live="polite">
          {session && <strong>{session.device}</strong>}
          {session && <dl>{COLUMNS.filter((c) => c.code !== 'device').map((c) => <div key={c.code}><dt>{c.code}</dt><dd>{session[c.code]}</dd></div>)}</dl>}
          <p>{card.line}</p>
        </aside>
      )}
      {open && step.kind !== 'door' && (
        <section className="quest-console" role="dialog" aria-label="Tu computadora" data-testid="session-console" data-step={step.id} data-phase={phase}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); } }}>
          <span className="quest-bit" style={{ backgroundImage: `url(${petSheet})` }} aria-hidden="true" />
          <div className="quest-talk">
            <div className="quest-steps">
              <span>Parte {screens.indexOf(step) + 1} de {screens.length}</span>
              {lesson && <ol>{PHASES.map((name, i) => <li key={name} aria-current={i === phase ? 'step' : undefined}>{name}</li>)}</ol>}
            </div>
            <p className={`quest-say ${reply?.tone ?? 'say'}`} role="status" data-testid="session-say">{reply?.text ?? line}</p>
            {step.kind === 'sql' && phase === MINE && !solved && <p className="quest-task">{step.task}</p>}
            {phase === 1 && reply?.tone === 'miss' && <p className="quest-task">{line}</p>}
            {step.kind === 'choice' && step.message && !solved && <blockquote className="session-message">{step.message}</blockquote>}
            {step.kind === 'sql' && hints > 0 && !solved && <p className="quest-hint" data-testid="session-hint">{step.hints[hints - 1]}</p>}
          </div>
          {step.kind === 'choice' ? (
            <div className="quest-form">
              {solved ? go : <div className="session-options" role="group" aria-label="Qué haces">
                {step.options.map((o, i) => <button key={o.text} ref={i ? undefined : (el) => { focus.current = el; }} type="button" data-testid={`session-option-${i}`} className={tried.includes(o.text) ? 'tried' : ''} onClick={() => choose(o)}>{o.text}</button>)}
              </div>}
            </div>
          ) : lesson && phase === 0 ? (
            <div className="quest-form">
              <dl className="quest-parts">{lesson.demo.parts.map((p) => <div key={p.code}><dt>{p.code}</dt><dd>{p.means}</dd></div>)}</dl>
              {solved ? go : <button key="show" ref={(el) => { focus.current = el; }} type="button" className="quest-ask" data-testid="session-show" disabled={busy} onClick={() => void practice()}>{busy ? 'Pensando…' : 'Ver qué contesta'}</button>}
            </div>
          ) : lesson && phase === 1 ? (
            <form className="quest-form" onSubmit={(e) => { e.preventDefault(); void practice(); }}>
              <p className="quest-fill">{lesson.fill.before}{solved ? <b>{blank}</b> : <input ref={(el) => { focus.current = el; }} aria-label="Lo que falta" data-testid="session-blank" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" maxLength={60} value={blank} onChange={(e) => setBlank(e.target.value)} />}{lesson.fill.after}</p>
              {solved ? go : <button key="try" type="submit" className="quest-ask" disabled={busy || !blank.trim()}>{busy ? 'Pensando…' : 'Probar'}</button>}
            </form>
          ) : (
            <form className="quest-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              {solved ? <p className="quest-done">{sql}</p> : <textarea ref={(el) => { focus.current = el; }} rows={2} aria-label="Tu pregunta en SQL" data-testid="session-sql" placeholder="SELECT … FROM sessions …" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={sql}
                onChange={(e) => setSql(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(); } }} />}
              {solved ? go : <button key="ask" type="submit" className="quest-ask" disabled={busy || !sql.trim()}>{busy ? 'Pensando…' : 'Preguntar'}</button>}
            </form>
          )}
          <footer>
            {lesson && phase === MINE && !solved && <span className="quest-model">Ejemplo: <code>{demoSql(lesson)}</code></span>}
            {peerConnected && step.kind === 'choice' && !solved && <span>Antes de elegir, comenten qué haría cada quien.</span>}
            <i />
            {step.kind === 'sql' && phase === MINE && !solved && hints < step.hints.length && <button type="button" data-testid="session-more" onClick={() => setHints(hints + 1)}>{hints ? 'Otra pista' : 'Pista'}</button>}
            {lesson && phase === MINE && !solved && <button type="button" onClick={() => goTo(index, 0)}>Repetir el ejemplo</button>}
            {phase < MINE && <button type="button" data-testid="session-skip" onClick={() => goTo(index, MINE)}>Ya lo sé</button>}
            <button type="button" aria-expanded={notes} onClick={() => setNotes(!notes)}>Bitácora</button>
            <button type="button" data-testid="session-close" onClick={() => setOpen(false)}>Alejarse</button>
          </footer>
        </section>
      )}
      {open && notes && (
        <aside className="quest-notes" aria-label="Tu bitácora" data-testid="session-notes">
          <button type="button" onClick={() => setNotes(false)}>Cerrar</button>
          <h3>Tu bitácora</h3>
          <p>{offline ? 'No se pudo guardar en tu cuenta. Sigue aquí, en este navegador.' : 'Se llena sola mientras avanzas.'}</p>
          <section>
            <h4>Etiquetas de las puertas (sessions)</h4>
            <dl>{COLUMNS.map((l) => <div key={l.code}><dt>{l.code}</dt><dd>{l.means}</dd></div>)}</dl>
          </section>
          {steps.slice(0, index + 1).filter((s) => learned[s.id] && (s !== step || solved)).reverse().map((s) => (
            <section key={s.id}>
              <h4>{s.topic}</h4>
              {s.note.map((n) => <p key={n}>{n}</p>)}
              {s.kind === 'sql' && <p className="quest-mine">Lo que funcionó: <code>{learned[s.id].sql}</code></p>}
            </section>
          ))}
        </aside>
      )}
    </>
  );
}
