import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import tiaPortrait from '../assets/tia-pixel.webp';
import { API_BASE } from '../api';
import type { WorldAction } from '../game/AdventureFlow';
import type { Row } from '../labs/sqlChallenges';
import type { Guide } from '../story/chapter1';
import { canonicalDataset, datasetSql, makeDataset } from './datasets';
import { LABELS, learn, loadLearned, noteFor, syncNotes } from './notes';
import { recordAttempt, saveNarrative } from './progress';
import {
  CRATES,
  asksFor,
  demoSql,
  explainError,
  fillSql,
  litCrates,
  loadQuest,
  react,
  saveQuest,
  type Lit,
} from './quest';
import { SandboxTimeout, SqlSandbox } from './sandboxClient';
import './quest.css';

export type QuestView = { opened: number[]; lit: Map<number, Lit> | null; guess: number[]; picking: boolean };
type Props = {
  playerId: string;
  token: string;
  roleSlot: 'owner' | 'guest';
  peerConnected: boolean;
  here: boolean;
  event: WorldAction;
  onSend: (action: string, data?: string) => void;
  onView: (view: QuestView) => void;
  onGuide: (guide: Guide) => void;
  onConsole: (open: boolean) => void;
  onSuccess: () => void;
  onDone: () => void;
  /** Interacciones que llegan del mundo: 'crate-3' o 'console'. */
  zone: MutableRefObject<((name: string) => void) | null>;
};
const NEED = 3;
const NOTEBOOK = `${API_BASE}/api/notebook`;
const setup = datasetSql(canonicalDataset);
type Tone = 'say' | 'miss' | 'win';
/** Mira un ejemplo → completa un hueco → te toca. */
const PHASES = ['Mira', 'Completa', 'Te toca'] as const;
const MINE = 2;
const roomForNotes = () => !matchMedia('(max-width: 1099px), (max-height: 520px)').matches;

export function VaultQuest({
  playerId,
  token,
  roleSlot,
  peerConnected,
  here,
  event,
  onSend,
  onView,
  onGuide,
  onConsole,
  onSuccess,
  onDone,
  zone,
}: Props) {
  const saved = useMemo(() => loadQuest(playerId), [playerId]);
  const asks = useMemo(() => asksFor(roleSlot), [roleSlot]);
  const [opened, setOpened] = useState(saved.opened);
  const [index, setIndex] = useState(saved.ask);
  const [card, setCard] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const ask = asks[index];
  const lesson = ask.lesson;
  const [phase, setPhase] = useState<number>(lesson ? 0 : MINE);
  const [learned, setLearned] = useState(() => loadLearned(playerId));
  const [offline, setOffline] = useState(false);
  const [notes, setNotes] = useState(roomForNotes);
  const [blank, setBlank] = useState('');
  // Al retomar, el campo trae la pregunta anterior: cada petición le agrega algo.
  const [sql, setSql] = useState(() => (index ? (loadLearned(playerId)[asks[index - 1].id]?.sql ?? '') : ''));
  const [lit, setLit] = useState<Map<number, Lit> | null>(null);
  const [guess, setGuess] = useState<number[]>([]);
  const [reply, setReply] = useState<{ tone: Tone; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [solved, setSolved] = useState(false);
  const box = useRef<SqlSandbox | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const gap = useRef<HTMLInputElement>(null);
  const show = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const seen = useRef<number | null>(null);
  const ready = opened.length >= NEED;
  const picking = open && phase === MINE && Boolean(ask.predict) && !lit && !solved;

  useEffect(
    () => () => {
      box.current?.dispose();
      box.current = null;
    },
    [],
  );
  useEffect(() => saveQuest(playerId, { opened, ask: index }), [playerId, opened, index]);
  useEffect(() => onView({ opened, lit, guess, picking }), [opened, lit, guess, picking, onView]);
  useEffect(() => onConsole(open), [open, onConsole]);
  useEffect(() => {
    const closest = CRATES.find((c) => !opened.includes(c.id));
    onGuide(
      ready
        ? {
            objective: 'Pregúntale a la pantalla',
            hint: 'Está a la derecha de las cajas. Acércate y pulsa E.',
            target: 'console',
          }
        : {
            objective: `Abre ${NEED} cajas (${opened.length} de ${NEED})`,
            hint: 'Acércate a una caja y pulsa E para ver sus etiquetas.',
            target: `crate-${closest?.id ?? 1}`,
          },
    );
  }, [opened, ready, onGuide]);
  useEffect(() => {
    if (!here) {
      setOpen(false);
      setCard(null);
    }
  }, [here]);
  // Antes de pintar: si el botón ya se ve, Enter ya funciona.
  useLayoutEffect(() => {
    if (!open) return;
    if (solved) next.current?.focus();
    else if (phase === 0) show.current?.focus();
    else if (phase === 1) gap.current?.focus();
    else {
      const input = field.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length); // listo para seguir escribiendo al final
    }
  }, [open, solved, index, phase]);
  // Reintenta los apuntes que no llegaron a la cuenta la vez anterior.
  useEffect(() => {
    void syncNotes(playerId, NOTEBOOK, token, asks, noteFor).then((ok) => setOffline(!ok));
  }, [playerId, token, asks]);

  zone.current = (name) => {
    if (name === 'console') {
      setCard(null);
      setOpen(true);
      return;
    }
    const id = Number(name.slice(6));
    if (picking) {
      setGuess((g) => (g.includes(id) ? g.filter((n) => n !== id) : [...g, id]));
      return;
    }
    if (open) return;
    setCard(id);
    setOpened((o) => (o.includes(id) ? o : [...o, id]));
  };

  const run = useCallback((text: string) => (box.current ??= new SqlSandbox()).run(setup, text), []);
  /** Motivo por el que no sirve, o null. Las estrictas se comprueban con otros almacenes para no aceptar nombres copiados. */
  const judge = useCallback(
    async (rows: Row[], text: string) => {
      const want = await run(ask.reference);
      if (!want.ok) throw new Error(want.error);
      const why = react(rows, want.rows, ask.strict);
      if (why || !ask.strict) return why;
      const seed = 1000 + (Date.now() % 9973);
      const sets = [
        canonicalDataset,
        makeDataset(seed),
        makeDataset(seed + 1),
        makeDataset(seed + 2, 'none'),
        makeDataset(seed + 3, 'all'),
      ];
      const out = await box.current!.validate(
        sets.map((d) => ({ id: d.id, sql: datasetSql(d) })),
        text,
        ask.reference,
      );
      return out.verdicts.every((v) => v.ok)
        ? null
        : 'Con estas cajas sale, pero mañana llegan otras y ya no serviría. Escribe la condición, no los nombres.';
    },
    [ask, run],
  );

  /** Ejemplo y hueco: se ejecutan de verdad y encienden las cajas, pero no cuentan como intento. */
  const practice = async () => {
    if (busy || solved || !lesson || (phase === 1 && !blank.trim())) return;
    setBusy(true);
    try {
      const want = await run(phase ? fillSql(lesson) : demoSql(lesson));
      if (!want.ok) throw new Error(want.error);
      const got = phase ? await run(fillSql(lesson, blank)) : want;
      if (!got.ok) {
        setLit(null);
        setReply({ tone: 'miss', text: explainError(got.error) });
        return;
      }
      setLit(litCrates(got.rows));
      const why = phase ? react(got.rows, want.rows, lesson.fill.strict) : null;
      setReply(why ? { tone: 'miss', text: why } : { tone: 'win', text: phase ? lesson.fill.win : lesson.demo.saw });
      if (why) return;
      setSolved(true);
      if (phase) onSuccess();
    } catch {
      setReply({ tone: 'miss', text: 'La pantalla parpadeó. Vuelve a intentarlo.' });
    } finally {
      setBusy(false);
    }
  };

  const submit = async (text: string, mine: boolean) => {
    if (busy || solved || !text.trim()) return;
    setBusy(true);
    try {
      const res = await run(text);
      if (!res.ok) {
        if (mine) {
          setLit(null);
          setReply({ tone: 'miss', text: explainError(res.error) });
          recordAttempt(playerId, {
            missionId: 'datavault-1',
            kind: ask.kind,
            challenge: ask.id,
            passed: false,
            datasetsPassed: 0,
            datasetsTotal: 1,
          });
        }
        return;
      }
      const now = litCrates(res.rows);
      if (mine || !open) setLit(now); // la pregunta de tu pareja no borra lo que estás mirando
      if (mine) onSend('vault-query', text.slice(0, 800));
      // El reto individual solo lo resuelve quien lo escribe.
      if (!mine && ask.kind === 'individual') return;
      const why = await judge(res.rows, text);
      if (mine)
        recordAttempt(playerId, {
          missionId: 'datavault-1',
          kind: peerConnected && ask.kind === 'guided' ? 'coop' : ask.kind,
          challenge: ask.id,
          passed: !why,
          datasetsPassed: why ? 0 : ask.strict ? 5 : 1,
          datasetsTotal: ask.strict ? 5 : 1,
        });
      if (why) {
        if (mine)
          setReply({
            tone: 'miss',
            text: now.size || !res.rows.length ? why : `Contestó «${Object.values(res.rows[0]).join(', ')}». ${why}`,
          });
        return;
      }
      setLit(now);
      const hit = guess.filter((id) => now.has(id)).length;
      const bet = guess.length
        ? hit === now.size && guess.length === hit
          ? ' Y le atinaste a todas.'
          : ` Le atinaste a ${hit} de ${now.size}.`
        : '';
      setSolved(true);
      onSuccess();
      setLearned(learn(playerId, ask.id, text));
      void syncNotes(playerId, NOTEBOOK, token, asks, noteFor).then((ok) => setOffline(!ok));
      setReply({ tone: 'win', text: `${mine ? '' : 'Tu pareja lo resolvió. '}${ask.win}${bet}` });
    } catch (e) {
      if (mine)
        setReply({
          tone: 'miss',
          text: e instanceof SandboxTimeout ? explainError(e.message) : 'La pantalla parpadeó. Vuelve a preguntar.',
        });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!event || event.playerId === playerId || event.action !== 'vault-query' || seen.current === event.sequence)
      return;
    seen.current = event.sequence;
    // Mientras alguien va en el ejemplo, la respuesta de su pareja no se lo salta.
    // Lo que empieza con «{» es de una parada de ciberseguridad, no una pregunta.
    if (here && ready && phase === MINE && event.data && !event.data.startsWith('{')) void submit(event.data, false);
  });

  const goTo = (nextIndex: number, nextPhase: number) => {
    setIndex(nextIndex);
    setPhase(nextPhase);
    setSolved(false);
    setReply(null);
    setHints(0);
    setLit(null);
    setGuess([]);
    setBlank('');
  };
  const advance = () => {
    if (phase < MINE) return goTo(index, phase + 1);
    if (index + 1 < asks.length) return goTo(index + 1, asks[index + 1].lesson ? 0 : MINE);
    saveNarrative(playerId, 'datavault-1', 'done');
    saveQuest(playerId, null);
    onDone();
  };

  const line = !lesson || phase === MINE ? ask.say : phase ? lesson.fill.say : lesson.demo.say;
  const product = canonicalDataset.products.find((p) => p.id === card);
  if (!here) return null;
  return (
    <>
      {product && !open && (
        <aside className="quest-card" data-testid="quest-card" aria-live="polite">
          <strong>{product.name}</strong>
          <dl>
            {Object.entries(product)
              .filter(([k]) => k !== 'id')
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          <p>
            {product.stock === 0
              ? 'Está vacía.'
              : opened.length === 1
                ? 'Cada etiqueta tiene un nombre y un valor.'
                : `Quedan ${product.stock}.`}
          </p>
        </aside>
      )}
      {open && (
        <section
          className="quest-console"
          role="dialog"
          aria-label="Pantalla del café"
          data-testid="quest-console"
          data-ask={ask.id}
          data-phase={phase}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              setOpen(false);
            }
          }}
        >
          <img src={tiaPortrait} alt="" />
          <div className="quest-talk">
            <div className="quest-steps">
              <span>
                Pregunta {index + 1} de {asks.length}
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
            <p className={`quest-say ${reply?.tone ?? 'say'}`} role="status" data-testid="quest-say">
              {reply?.text ?? line}
            </p>
            {phase === MINE && !solved && (
              <p className="quest-task" data-testid="quest-task">
                {ask.task}
              </p>
            )}
            {phase === 1 && reply?.tone === 'miss' && <p className="quest-task">{line}</p>}
            {picking && !reply && !guess.length && (
              <p className="quest-tip">Si quieres, antes toca las cajas que crees que se van a encender.</p>
            )}
            {hints > 0 && !solved && (
              <p className="quest-hint" data-testid="quest-hint">
                {ask.hints[hints - 1]}
              </p>
            )}
          </div>
          {lesson && phase === 0 ? (
            <div className="quest-form">
              <dl className="quest-parts" data-testid="quest-demo">
                {lesson.demo.parts.map((p) => (
                  <div key={p.code}>
                    <dt>{p.code}</dt>
                    <dd>{p.means}</dd>
                  </div>
                ))}
              </dl>
              {solved ? (
                <button
                  key="next"
                  ref={next}
                  type="button"
                  className="quest-ask"
                  data-testid="quest-next"
                  onClick={advance}
                >
                  Ahora complétala
                </button>
              ) : (
                <button
                  key="show"
                  ref={show}
                  type="button"
                  className="quest-ask"
                  data-testid="quest-show"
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
              <p className="quest-fill" data-testid="quest-fill">
                {lesson.fill.before}
                {solved ? (
                  <b>{blank}</b>
                ) : (
                  <input
                    ref={gap}
                    aria-label="Lo que falta"
                    data-testid="quest-blank"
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
                <button
                  key="next"
                  ref={next}
                  type="button"
                  className="quest-ask"
                  data-testid="quest-next"
                  onClick={advance}
                >
                  Ahora yo
                </button>
              ) : (
                <button
                  key="try"
                  type="submit"
                  className="quest-ask"
                  data-testid="quest-try"
                  disabled={busy || !blank.trim()}
                >
                  {busy ? 'Pensando…' : 'Probar'}
                </button>
              )}
            </form>
          ) : (
            <form
              className="quest-form"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(sql, true);
              }}
            >
              {/* Resuelto: la pregunta queda como texto. Un campo bloqueado con cursor parece descompuesto. */}
              {solved ? (
                <p className="quest-done" data-testid="quest-done">
                  {sql}
                </p>
              ) : (
                <textarea
                  ref={field}
                  rows={2}
                  aria-label="Tu pregunta en SQL"
                  data-testid="quest-sql"
                  placeholder="SELECT … FROM …"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={sql}
                  onChange={(e) => setSql(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void submit(sql, true);
                    }
                  }}
                />
              )}
              {solved ? (
                <button
                  key="next"
                  ref={next}
                  type="button"
                  className="quest-ask"
                  data-testid="quest-next"
                  onClick={advance}
                >
                  {index + 1 < asks.length ? 'Siguiente pregunta' : 'Encender las luces'}
                </button>
              ) : (
                <button
                  key="ask"
                  type="submit"
                  className="quest-ask"
                  data-testid="quest-ask"
                  disabled={busy || !sql.trim()}
                >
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
            {peerConnected && ask.kind === 'guided' && phase === MINE && (
              <span>Túrnense: una persona escribe y la otra dice qué falta.</span>
            )}
            <i />
            {phase === MINE && !solved && hints < ask.hints.length && (
              <button type="button" data-testid="quest-more" onClick={() => setHints(hints + 1)}>
                {hints ? 'Otra pista' : 'Pista'}
              </button>
            )}
            {lesson && phase === MINE && !solved && (
              <button type="button" data-testid="quest-again" onClick={() => goTo(index, 0)}>
                Repetir el ejemplo
              </button>
            )}
            {phase < MINE && (
              <button type="button" data-testid="quest-skip" onClick={() => goTo(index, MINE)}>
                Ya lo sé
              </button>
            )}
            <button
              type="button"
              data-testid="quest-notes-toggle"
              aria-expanded={notes}
              onClick={() => setNotes(!notes)}
            >
              Bitácora
            </button>
            <button type="button" data-testid="quest-close" onClick={() => setOpen(false)}>
              Alejarse
            </button>
          </footer>
        </section>
      )}
      {open && notes && (
        <aside className="quest-notes" aria-label="Tu bitácora" data-testid="quest-notes">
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
            <h4>Etiquetas de las cajas (products)</h4>
            <dl>
              {LABELS.map((l) => (
                <div key={l.code}>
                  <dt>{l.code}</dt>
                  <dd>{l.means}</dd>
                </div>
              ))}
            </dl>
          </section>
          {asks
            .slice(0, index + 1)
            .filter((a) => a.lesson)
            .reverse()
            .map((a) => (
              <section key={a.id} data-testid={`quest-note-${a.id}`}>
                <h4>{a.topic}</h4>
                <dl>
                  {a
                    .lesson!.demo.parts.filter((p) => a.id === 'nombres' || !p.code.startsWith('FROM'))
                    .map((p) => (
                      <div key={p.code}>
                        <dt>{p.code}</dt>
                        <dd>{p.means}</dd>
                      </div>
                    ))}
                </dl>
                {learned[a.id] && (a !== ask || (phase === MINE && solved)) && (
                  <p className="quest-mine">
                    Lo que funcionó: <code>{learned[a.id].sql}</code>
                  </p>
                )}
              </section>
            ))}
        </aside>
      )}
    </>
  );
}
