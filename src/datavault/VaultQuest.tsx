import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import tiaPortrait from '../assets/tia-pixel.png';
import type { WorldAction } from '../game/AdventureFlow';
import type { Row } from '../labs/sqlChallenges';
import type { Guide } from '../story/chapter1';
import { canonicalDataset, datasetSql, makeDataset } from './datasets';
import { recordAttempt, saveNarrative } from './progress';
import { CRATES, asksFor, explainError, litCrates, loadQuest, react, saveQuest, type Lit } from './quest';
import { SandboxTimeout, SqlSandbox } from './sandboxClient';
import './quest.css';

export type QuestView = { opened: number[]; lit: Map<number, Lit> | null; guess: number[]; picking: boolean };
type Props = {
  playerId: string;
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
const setup = datasetSql(canonicalDataset);
type Tone = 'say' | 'miss' | 'win';

export function VaultQuest({ playerId, roleSlot, peerConnected, here, event, onSend, onView, onGuide, onConsole, onSuccess, onDone, zone }: Props) {
  const saved = useMemo(() => loadQuest(playerId), [playerId]);
  const asks = useMemo(() => asksFor(roleSlot), [roleSlot]);
  const [opened, setOpened] = useState(saved.opened);
  const [index, setIndex] = useState(saved.ask);
  const [card, setCard] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const ask = asks[index];
  const [sql, setSql] = useState(ask.starter ?? '');
  const [lit, setLit] = useState<Map<number, Lit> | null>(null);
  const [guess, setGuess] = useState<number[]>([]);
  const [reply, setReply] = useState<{ tone: Tone; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [solved, setSolved] = useState(false);
  const box = useRef<SqlSandbox | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const seen = useRef<number | null>(null);
  const ready = opened.length >= NEED;
  const picking = open && Boolean(ask.predict) && !lit && !solved;

  useEffect(() => () => { box.current?.dispose(); box.current = null; }, []);
  useEffect(() => saveQuest(playerId, { opened, ask: index }), [playerId, opened, index]);
  useEffect(() => onView({ opened, lit, guess, picking }), [opened, lit, guess, picking, onView]);
  useEffect(() => onConsole(open), [open, onConsole]);
  useEffect(() => {
    const closest = CRATES.find((c) => !opened.includes(c.id));
    onGuide(ready
      ? { objective: 'Pregúntale a la pantalla', hint: 'Cada caja es una fila. Sus etiquetas son las columnas.', target: 'console' }
      : { objective: `Abre ${NEED} cajas (${opened.length} de ${NEED})`, hint: 'Mira qué etiquetas tienen por dentro.', target: `crate-${closest?.id ?? 1}` });
  }, [opened, ready, onGuide]);
  useEffect(() => { if (!here) { setOpen(false); setCard(null); } }, [here]);
  useEffect(() => {
    if (!open) return;
    if (solved) next.current?.focus();
    else {
      const input = field.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length); // listo para seguir escribiendo al final
    }
  }, [open, solved, index]);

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
  const judge = useCallback(async (rows: Row[], text: string) => {
    const want = await run(ask.reference);
    if (!want.ok) throw new Error(want.error);
    const why = react(rows, want.rows, ask.strict);
    if (why || !ask.strict) return why;
    const seed = 1000 + (Date.now() % 9973);
    const sets = [canonicalDataset, makeDataset(seed), makeDataset(seed + 1), makeDataset(seed + 2, 'none'), makeDataset(seed + 3, 'all')];
    const out = await box.current!.validate(sets.map((d) => ({ id: d.id, sql: datasetSql(d) })), text, ask.reference);
    return out.verdicts.every((v) => v.ok) ? null : 'Con estas cajas sale, pero mañana llegan otras y ya no serviría. Escribe la condición, no los nombres.';
  }, [ask, run]);

  const submit = async (text: string, mine: boolean) => {
    if (busy || solved || !text.trim()) return;
    setBusy(true);
    try {
      const res = await run(text);
      if (!res.ok) {
        if (mine) {
          setLit(null);
          setReply({ tone: 'miss', text: explainError(res.error) });
          recordAttempt(playerId, { missionId: 'datavault-1', kind: ask.kind, challenge: ask.id, passed: false, datasetsPassed: 0, datasetsTotal: 1 });
        }
        return;
      }
      const now = litCrates(res.rows);
      if (mine || !open) setLit(now); // la pregunta de tu pareja no borra lo que estás mirando
      if (mine) onSend('vault-query', text.slice(0, 800));
      // El reto individual solo lo resuelve quien lo escribe.
      if (!mine && ask.kind === 'individual') return;
      const why = await judge(res.rows, text);
      if (mine) recordAttempt(playerId, { missionId: 'datavault-1', kind: peerConnected && ask.kind === 'guided' ? 'coop' : ask.kind, challenge: ask.id, passed: !why, datasetsPassed: why ? 0 : ask.strict ? 5 : 1, datasetsTotal: ask.strict ? 5 : 1 });
      if (why) {
        if (mine) setReply({ tone: 'miss', text: now.size || !res.rows.length ? why : `Contestó «${Object.values(res.rows[0]).join(', ')}». ${why}` });
        return;
      }
      setLit(now);
      const hit = guess.filter((id) => now.has(id)).length;
      const bet = guess.length ? (hit === now.size && guess.length === hit ? ' Y le atinaste a todas.' : ` Le atinaste a ${hit} de ${now.size}.`) : '';
      setSolved(true);
      onSuccess();
      setReply({ tone: 'win', text: `${mine ? '' : 'Tu pareja lo resolvió. '}${ask.win}${bet}` });
    } catch (e) {
      if (mine) setReply({ tone: 'miss', text: e instanceof SandboxTimeout ? explainError(e.message) : 'La pantalla parpadeó. Vuelve a preguntar.' });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!event || event.playerId === playerId || event.action !== 'vault-query' || seen.current === event.sequence) return;
    seen.current = event.sequence;
    if (here && ready && event.data) void submit(event.data, false);
  });

  const advance = () => {
    if (index + 1 < asks.length) {
      setIndex(index + 1);
      setSolved(false);
      setReply(null);
      setHints(0);
      setLit(null);
      setGuess([]);
      return;
    }
    saveNarrative(playerId, 'datavault-1', 'done');
    saveQuest(playerId, null);
    onDone();
  };

  const words = [...new Set(asks.slice(0, solved ? index + 1 : index).flatMap((a) => a.unlocks))].filter((w) => w !== ',');
  const product = canonicalDataset.products.find((p) => p.id === card);
  if (!here) return null;
  return (
    <>
      {product && !open && (
        <aside className="quest-card" data-testid="quest-card" aria-live="polite">
          <strong>{product.name}</strong>
          <dl>{Object.entries(product).filter(([k]) => k !== 'id').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p>{product.stock === 0 ? 'Está vacía.' : opened.length === 1 ? 'Cada etiqueta tiene un nombre y un valor.' : `Quedan ${product.stock}.`}</p>
        </aside>
      )}
      {open && (
        <section className="quest-console" role="dialog" aria-label="Pantalla del café" data-testid="quest-console" data-ask={ask.id}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); } }}>
          <img src={tiaPortrait} alt="" />
          <div className="quest-talk">
            <p className={`quest-say ${reply?.tone ?? 'say'}`} role="status" data-testid="quest-say">{reply?.text ?? ask.say}</p>
            {reply?.tone === 'miss' && <p className="quest-tip">Lo que pidió: {ask.say}</p>}
            {!solved && !reply && <p className="quest-tip">{picking && !guess.length ? 'Antes de preguntar, toca las cajas que crees que se van a encender. ' : ''}{ask.tip}</p>}
            {hints > 0 && !solved && <p className="quest-hint" data-testid="quest-hint">{ask.hints[hints - 1]}</p>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void submit(sql, true); }}>
            {/* Resuelto: la pregunta queda como texto. Un campo bloqueado con cursor parece descompuesto. */}
            {solved ? <p className="quest-done" data-testid="quest-done">{sql}</p> : <textarea ref={field} rows={2} aria-label="Tu pregunta en SQL" data-testid="quest-sql" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={sql}
              onChange={(e) => setSql(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(sql, true); } }} />}
            {solved
              ? <button key="next" ref={next} type="button" className="quest-ask" data-testid="quest-next" onClick={advance}>{index + 1 < asks.length ? 'Siguiente pregunta' : 'Encender las luces'}</button>
              : <button key="ask" type="submit" className="quest-ask" data-testid="quest-ask" disabled={busy || !sql.trim()}>{busy ? 'Pensando…' : 'Preguntar'}</button>}
          </form>
          <footer>
            <span className="quest-words" aria-label="Palabras que ya sabes">{words.map((w) => <b key={w}>{w}</b>)}</span>
            {peerConnected && ask.kind === 'guided' && <span>Túrnense: una persona escribe y la otra dice qué falta.</span>}
            {!solved && hints < ask.hints.length && <button type="button" data-testid="quest-more" onClick={() => setHints(hints + 1)}>{hints ? 'Otra pista' : 'Pista'}</button>}
            <button type="button" data-testid="quest-close" onClick={() => setOpen(false)}>Alejarse</button>
          </footer>
        </section>
      )}
    </>
  );
}
