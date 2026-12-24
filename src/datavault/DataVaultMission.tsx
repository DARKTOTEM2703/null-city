import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import tiaSprite from '../assets/tia-pixel.png';
import { CodeSymbolBar } from '../components/CodeSymbolBar';
import type { WorldAction } from '../game/AdventureFlow';
import type { Row } from '../labs/sqlChallenges';
import './datavault.css';
import { canonicalDataset, datasetSql, hashString, makeDataset, type Dataset } from './datasets';
import { mission1, type Challenge } from './mission1';
import { loadNarrative, recordAttempt, saveNarrative, STEP_ORDER, type MissionStep } from './progress';
import { SandboxTimeout, SqlSandbox } from './sandboxClient';

type Props = {
  playerId: string;
  roleSlot: 'owner' | 'guest';
  peerConnected: boolean;
  event: WorldAction;
  onSend: (action: string, data?: string) => void;
  onClose: () => void;
};
type Role = 'analyst' | 'writer';
type Verdict = { ok: boolean; lines: string[] } | null;

const LABELS = ['datos visibles', 'otros datos A', 'otros datos B', 'sin productos que cumplan', 'todo agotado'];
const COLUMN_OPTIONS = ['name', 'name, stock', 'name, category', 'name, price_cents', '*'];
const FILTER_OPTIONS = ['stock = 0', 'stock < 5', 'stock > 10', 'price_cents < 5000', 'sin filtro'];
const ORDER_OPTIONS = ['name', 'stock, name', 'price_cents, name', 'sin orden'];

const sets = (first: Dataset, seed: number): Dataset[] => [
  first,
  makeDataset(seed),
  makeDataset(seed + 1),
  makeDataset(seed + 2, 'none'),
  makeDataset(seed + 3, 'all'),
];
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

function DataTable({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="dv-empty">Sin filas.</p>;
  const cols = Object.keys(rows[0]);
  return (
    <div className="dv-table-wrap">
      <table className="dv-table">
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{String(r[c] ?? 'NULL')}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function DataVaultMission({ playerId, roleSlot, peerConnected, event, onSend, onClose }: Props) {
  const [step, setStep] = useState<MissionStep>(() => {
    const saved = loadNarrative(playerId)[mission1.id];
    return saved === 'done' ? 'done' : saved && STEP_ORDER.indexOf(saved) > 0 ? saved : 'brief';
  });
  const sandbox = useRef<SqlSandbox | null>(null);
  const handled = useRef<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [sql, setSql] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [notice, setNotice] = useState('');
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [inspected, setInspected] = useState<number[]>([]);
  const [crate, setCrate] = useState<number | null>(null);
  const [guess, setGuess] = useState<Record<string, number | undefined>>({});
  const [ran, setRan] = useState<string[]>([]);
  const [plan, setPlan] = useState({ columns: COLUMN_OPTIONS[4], filter: FILTER_OPTIONS[4], order: ORDER_OPTIONS[3] });
  const [planMsg, setPlanMsg] = useState('');
  const [partnerPlan, setPartnerPlan] = useState('');
  const [partnerQuery, setPartnerQuery] = useState('');
  const [partnerVerdict, setPartnerVerdict] = useState('');
  const [partnerReady, setPartnerReady] = useState(false);
  const [iWant, setIWant] = useState(false);
  const [partnerWants, setPartnerWants] = useState(false);
  const [solved, setSolved] = useState(false);
  const [clues, setClues] = useState(0);

  const seed = useMemo(() => hashString(playerId), [playerId]);
  const soloChallenge: Challenge = roleSlot === 'owner' ? mission1.solo.owner : mission1.solo.guest;
  const soloData = useMemo(() => makeDataset(seed), [seed]);
  const challenge: Challenge | null = step === 'coop1' ? mission1.coop1 : step === 'coop2' ? mission1.coop2 : step === 'solo' ? soloChallenge : null;
  const visible = step === 'solo' ? soloData : canonicalDataset;

  // Rol por ronda: la ronda 2 intercambia funciones. Sin pareja conectada se practican ambos.
  const roundRole: Role = (roleSlot === 'owner') === (step === 'coop1') ? 'analyst' : 'writer';
  // Jugar en pareja es una elección de ambas personas. Mientras no coincidan aquí, cada quien resuelve a solas.
  const inCoop = step === 'coop1' || step === 'coop2';
  const team = inCoop && peerConnected && iWant && partnerWants;
  const solitary = !team;
  const role: Role = solitary ? 'writer' : roundRole;

  useEffect(() => () => sandbox.current?.dispose(), []);
  const box = () => (sandbox.current ??= new SqlSandbox());
  const go = useCallback(
    (next: MissionStep) => {
      saveNarrative(playerId, mission1.id, next);
      setStep(next);
      setSql('');
      setRows(null);
      setNotice('');
      setVerdict(null);
      setSolved(false);
      setPlanMsg('');
      setPartnerPlan('');
      setPartnerQuery('');
      setPartnerVerdict('');
      setClues(0);
    },
    [playerId],
  );

  // Mensajes del compañero (el servidor solo retransmite texto acotado).
  useEffect(() => {
    if (!event || event.playerId === playerId || !event.action.startsWith('vault-')) return;
    if (handled.current === event.sequence) return; // cada mensaje se procesa una sola vez
    handled.current = event.sequence;
    if (event.action === 'vault-plan') setPartnerPlan(event.data ?? '');
    if (event.action === 'vault-query') setPartnerQuery(event.data ?? '');
    if (event.action === 'vault-verdict') setPartnerVerdict(event.data ?? '');
    if (event.action === 'vault-team') {
      if (event.data === 'left') {
        setPartnerReady(false);
        setPartnerWants(false);
        setIWant(false);
      } else {
        if (event.data === 'team') setPartnerWants(true);
        if (!partnerReady && step === 'coop1') onSend('vault-team', 'ready'); // responde una sola vez
        setPartnerReady(true);
      }
    }
    if (event.action === 'vault-swap' && team) go(step === 'coop1' ? 'coop2' : 'solo');
  }, [event, playerId, step, go, team, partnerReady, onSend]);

  // Avisa cuándo se puede jugar en pareja y cuándo ya no: así nadie se queda esperando a quien se fue.
  const sendRef = useRef(onSend);
  sendRef.current = onSend;
  useEffect(() => {
    if (!inCoop) return;
    if (step === 'coop1') sendRef.current('vault-team', 'ready');
  }, [inCoop, step, peerConnected]);
  const inCoopRef = useRef(inCoop);
  inCoopRef.current = inCoop;
  useEffect(() => () => { if (inCoopRef.current) sendRef.current('vault-team', 'left'); }, []);
  useEffect(() => {
    if (peerConnected) return;
    setPartnerReady(false);
    setPartnerWants(false);
    setIWant(false);
  }, [peerConnected]);

  const guarded = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      setNotice(e instanceof SandboxTimeout ? e.message : 'El sandbox no pudo responder. Intenta de nuevo.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const execute = async (text: string, data: Dataset = visible) => {
    setVerdict(null);
    setNotice('');
    const res = await guarded(() => box().run(datasetSql(data), text));
    if (!res) return null;
    if (res.ok) {
      setRows(res.rows);
      setNotice(res.truncated ? 'Resultado recortado por límite de tamaño.' : `${res.rows.length} fila(s).`);
    } else {
      setRows(null);
      setNotice(`Mensaje de SQL: ${res.error}`);
    }
    return res;
  };

  const runGuided = async (text: string) => {
    setSql(text);
    const res = await execute(text);
    if (res?.ok) {
      setRan((r) => [...new Set([...r, text])]);
      recordAttempt(playerId, { missionId: mission1.id, kind: 'guided', challenge: text.slice(0, 60), passed: true, datasetsPassed: 1, datasetsTotal: 1 });
    }
  };

  const check = async () => {
    if (!challenge) return;
    setNotice('');
    setVerdict(null);
    const kind = step === 'solo' ? 'individual' : 'coop';
    const dsets = step === 'solo' ? sets(soloData, seed + Date.now() % 997) : sets(canonicalDataset, 1000 + (Date.now() % 9973));
    const out = await guarded(() =>
      box().validate(dsets.map((d) => ({ id: d.id, sql: datasetSql(d) })), sql, challenge.reference),
    );
    if (!out) {
      if (team) onSend('vault-verdict', 'timeout');
      return;
    }
    if (out.visible.ok) setRows(out.visible.rows);
    const passed = out.verdicts.filter((v) => v.ok).length;
    const ok = passed === out.verdicts.length;
    recordAttempt(playerId, { missionId: mission1.id, kind, challenge: challenge.id, passed: ok, datasetsPassed: passed, datasetsTotal: out.verdicts.length });
    setVerdict({
      ok,
      lines: out.verdicts.map((v, i) => `${v.ok ? '✓' : '✗'} ${LABELS[i]}${v.ok ? '' : ` — ${v.message}`}`),
    });
    setSolved(ok);
    if (team) onSend('vault-verdict', ok ? 'ok' : 'bad');
    if (!ok && out.verdicts[0].ok) setNotice('Funciona con los datos visibles pero no con otros: tu consulta debe resolver el problema, no solo esta tabla.');
  };

  const sendPlan = () => {
    if (!challenge) return;
    const right = norm(plan.columns) === norm(challenge.analysis.columns) && norm(plan.filter) === norm(challenge.analysis.filter) && norm(plan.order) === norm(challenge.analysis.order);
    if (!right) {
      setPlanMsg('Vuelve a leer lo que pidió Tía Pixel: algo de las columnas, el filtro o el orden no coincide.');
      return;
    }
    const text = `columnas: ${plan.columns} · filtro: ${plan.filter} · orden: ${plan.order}`;
    setPlanMsg('Requisitos listos y enviados.');
    setPartnerPlan(solitary ? text : partnerPlan);
    onSend('vault-plan', text);
  };

  const next = (to: MissionStep) => {
    if (team) onSend('vault-swap');
    else if (inCoop) onSend('vault-team', 'left');
    go(to);
  };

  const guessOk = (k: 'columns' | 'filter') => guess[k] === mission1.predictions[k].answer;
  const canLeave: Partial<Record<MissionStep, boolean>> = {
    explore: inspected.length >= 3,
    select: guessOk('columns') && mission1.guided.select.every((q) => ran.includes(q)),
    where: guessOk('filter') && mission1.guided.where.every((q) => ran.includes(q)),
  };
  const idx = STEP_ORDER.indexOf(step);

  const editor = (hint?: string) => (
    <>
      <CodeSymbolBar aria-label="Consulta SQL de la misión" spellCheck={false} value={sql} onChange={setSql} />
      <div className="dv-actions">
        <button data-testid="dv-run" disabled={busy || !sql.trim()} onClick={() => void execute(sql)}>▶ EJECUTAR</button>
        {challenge && <button data-testid="dv-check" disabled={busy || !sql.trim()} onClick={() => void check()}>✔ COMPROBAR CON VARIOS DATOS</button>}
        {challenge && step !== 'solo' && !solitary && role === 'writer' && (
          <button data-testid="dv-share" disabled={!sql.trim()} onClick={() => onSend('vault-query', sql)}>↗ COMPARTIR CON MI PAREJA</button>
        )}
      </div>
      {hint && <p className="dv-hint">{hint}</p>}
    </>
  );
  const output = (
    <>
      {busy && <p className="dv-status" role="status">Consultando en un sandbox aislado…</p>}
      {!busy && notice && <p className="dv-status" role="status" data-testid="dv-notice">{notice}</p>}
      {rows && <DataTable rows={rows} />}
    </>
  );

  return (
    <div className="dv-shade" role="dialog" aria-modal="true" aria-label="Data Vault: Estantes vacíos" data-testid="datavault">
      <section className="dv-panel">
        <header className="dv-head">
          <div><small>// DATA VAULT · MISIÓN 1 · PRÁCTICA SIN NOTA</small><h2>{mission1.title}</h2></div>
          <ol className="dv-steps" aria-label="Progreso de la misión">{STEP_ORDER.map((s, i) => <li key={s} className={i < idx ? 'past' : i === idx ? 'now' : ''} aria-current={i === idx ? 'step' : undefined} aria-label={`Paso ${i + 1}`} />)}</ol>
          <button className="dv-close" onClick={onClose} aria-label="Cerrar misión">×</button>
        </header>

        {step === 'brief' && (
          <div className="dv-body" data-testid="dv-brief">
            <div className="dv-npc"><img src={tiaSprite} alt="Tía Pixel" /><blockquote><b>Tía Pixel</b><p>“{mission1.problem}”</p><p>“Si aprenden a preguntarle a esa base de datos, el café vuelve a tener las luces de reposición encendidas. Pasen al almacén y miren qué hay.”</p></blockquote></div>
            <button className="dv-primary" data-testid="dv-next" onClick={() => go('explore')}>IR AL ALMACÉN →</button>
          </div>
        )}

        {step === 'explore' && (
          <div className="dv-body" data-testid="dv-explore">
            <p><b>Explora el almacén.</b> Una <b>tabla</b> es una estantería; cada <b>fila</b> es una caja; cada <b>columna</b> es una etiqueta de la caja. Abre al menos tres cajas.</p>
            <div className="dv-shelf" role="group" aria-label="Estantería de la tabla products">
              {canonicalDataset.products.map((p) => (
                <button key={p.id} data-testid={`crate-${p.id}`} className={`dv-crate ${p.stock === 0 ? 'empty' : ''} ${inspected.includes(p.id) ? 'seen' : ''}`} onClick={() => { setCrate(p.id); setInspected((l) => [...new Set([...l, p.id])]); }}>
                  <span>▣</span><small>caja {p.id}</small>
                </button>
              ))}
            </div>
            {crate && (() => { const p = canonicalDataset.products.find((x) => x.id === crate)!; return (
              <dl className="dv-card" data-testid="dv-crate-card">{Object.entries(p).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
            ); })()}
            <p className="dv-hint">Abiertas: {inspected.length}/3. Fíjate en las cajas con stock 0: están vacías.</p>
            <button className="dv-primary" data-testid="dv-next" disabled={!canLeave.explore} onClick={() => go('schema')}>VER EL PLANO →</button>
          </div>
        )}

        {step === 'schema' && (
          <div className="dv-body" data-testid="dv-schema">
            <p><b>El plano de la base.</b> Dos tablas conectadas. En esta misión usarás <code>products</code>; <code>orders</code> aparecerá después.</p>
            <div className="dv-er">
              <div className="dv-entity"><h4>products</h4><ul><li><b>id</b> · clave</li><li>name</li><li>category</li><li>stock</li><li>price_cents</li></ul></div>
              <div className="dv-link" aria-label="orders.product_id apunta a products.id"><span>product_id → id</span><i /></div>
              <div className="dv-entity"><h4>orders</h4><ul><li><b>id</b> · clave</li><li className="fk">product_id</li><li>quantity</li><li>customer</li><li>status</li></ul></div>
            </div>
            <p className="dv-hint">Cada pedido guarda solo el <code>product_id</code>: es la etiqueta que lo une con una caja de products.</p>
            <button className="dv-primary" data-testid="dv-next" onClick={() => go('select')}>EMPEZAR A PREGUNTAR →</button>
          </div>
        )}

        {(step === 'select' || step === 'where') && (
          <div className="dv-body" data-testid={`dv-${step}`}>
            {step === 'select' ? (
              <p><b>SELECT … FROM …</b>: <code>FROM</code> dice de qué tabla tomas los datos; <code>SELECT</code> dice qué columnas quieres ver. <code>*</code> significa “todas”.</p>
            ) : (
              <p><b>WHERE</b> deja solo las filas que cumplen una condición (<code>stock = 0</code>, <code>stock &lt; 5</code>). <b>ORDER BY</b> ordena el resultado; <code>DESC</code> lo invierte. Siempre van después de FROM.</p>
            )}
            <fieldset className="dv-predict"><legend>Antes de ejecutar, predice: {mission1.predictions[step === 'select' ? 'columns' : 'filter'].question}</legend>
              {mission1.predictions[step === 'select' ? 'columns' : 'filter'].options.map((o, i) => {
                const k = step === 'select' ? 'columns' : 'filter';
                return <label key={o}><input type="radio" name={`g-${k}`} data-testid={`guess-${k}-${i}`} checked={guess[k] === i} onChange={() => setGuess((g) => ({ ...g, [k]: i }))} /> {o}</label>;
              })}
              {guess[step === 'select' ? 'columns' : 'filter'] !== undefined && (
                <p role="status" className={guessOk(step === 'select' ? 'columns' : 'filter') ? 'dv-ok' : 'dv-bad'}>{guessOk(step === 'select' ? 'columns' : 'filter') ? 'Bien: ahora compruébalo ejecutando.' : 'Todavía no: ejecuta las consultas guiadas y observa antes de volver a elegir.'}</p>
              )}
            </fieldset>
            <div className="dv-guided">{mission1.guided[step].map((q) => <button key={q} data-testid="dv-guided" className={ran.includes(q) ? 'done' : ''} disabled={busy} onClick={() => void runGuided(q)}>{ran.includes(q) ? '✓ ' : '▶ '}{q}</button>)}</div>
            {editor('Puedes editar la consulta y volver a ejecutarla: cambiar una columna es la mejor forma de entender.')}
            {output}
            <button className="dv-primary" data-testid="dv-next" disabled={!canLeave[step]} onClick={() => go(step === 'select' ? 'where' : 'coop1')}>{step === 'select' ? 'SIGUIENTE: FILTRAR →' : 'AHORA TÚ →'}</button>
          </div>
        )}

        {(step === 'coop1' || step === 'coop2') && challenge && (
          <div className="dv-body" data-testid={`dv-${step}`}>
            <p className="dv-request"><b>Tía Pixel pide ({solitary ? 'ahora escribes tú' : step === 'coop1' ? 'ronda 1/2' : 'ronda 2/2 · roles intercambiados'}):</b> {challenge.request}</p>
            {step === 'coop1' && !team && partnerReady && !solved && (
              <div className="dv-invite" role="status" data-testid="dv-team">
                {iWant ? <span>Esperando a que tu pareja acepte. Mientras tanto puedes seguir a solas.</span> : (
                  <>
                    <span>{partnerWants ? 'Tu pareja quiere resolverlo contigo.' : 'Tu pareja también está en este reto.'}</span>
                    <button data-testid="dv-team-join" onClick={() => { setIWant(true); onSend('vault-team', 'team'); }}>{partnerWants ? 'Aceptar' : 'Resolverlo en pareja'}</button>
                  </>
                )}
              </div>
            )}
            {!solitary && <p className="dv-roles">Tu rol: <b data-testid="dv-role">{role === 'analyst' ? 'ANALISTA (requisitos y revisión)' : 'QUIEN ESCRIBE (la consulta)'}</b></p>}
            <details className="dv-source" open><summary>Tabla <code>products</code></summary><DataTable rows={canonicalDataset.products} /></details>
            {role === 'analyst' && (
              <div className="dv-plan" data-testid="dv-plan">
                <p>Traduce el pedido a requisitos. Quien escribe solo verá lo que envíes.</p>
                <label>Columnas<select value={plan.columns} onChange={(e) => setPlan({ ...plan, columns: e.target.value })}>{COLUMN_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select></label>
                <label>Filtro<select value={plan.filter} onChange={(e) => setPlan({ ...plan, filter: e.target.value })}>{FILTER_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select></label>
                <label>Orden<select value={plan.order} onChange={(e) => setPlan({ ...plan, order: e.target.value })}>{ORDER_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select></label>
                <button data-testid="dv-send-plan" onClick={sendPlan}>ENVIAR REQUISITOS</button>
                {planMsg && <p role="status" className={planMsg.startsWith('Requisitos') ? 'dv-ok' : 'dv-bad'}>{planMsg}</p>}
                {!solitary && <div className="dv-review"><b>Consulta de tu pareja:</b> <code data-testid="dv-partner-query">{partnerQuery || 'todavía no ha compartido nada'}</code>
                  <button data-testid="dv-review-run" disabled={!partnerQuery || busy} onClick={() => { setSql(partnerQuery); void execute(partnerQuery); }}>EJECUTAR PARA REVISAR</button></div>}
              </div>
            )}
            {role === 'writer' && (
              <div className="dv-write">
                {!solitary && <p className="dv-plan-in"><b>Requisitos del analista:</b> <span data-testid="dv-plan-in">{partnerPlan || 'esperando que tu pareja los envíe…'}</span></p>}
                {solitary && (
                  <div className="dv-clues">
                    {[`Columnas que necesitas: ${challenge.analysis.columns}`, `Filas que se quedan: ${challenge.analysis.filter}`, `Orden: ${challenge.analysis.order}`].slice(0, clues).map((c) => <p key={c} className="dv-hint">{c}</p>)}
                    {clues < 3 && <button data-testid="dv-clue" onClick={() => setClues(clues + 1)}>{clues ? 'Otra pista' : 'Dame una pista'}</button>}
                  </div>
                )}
                {editor('Escribe la consulta desde cero. Se comprobará con varios conjuntos de datos, no solo con esta tabla.')}
              </div>
            )}
            {role === 'analyst' && !solitary && partnerVerdict && <p role="status" className={partnerVerdict === 'ok' ? 'dv-ok' : 'dv-bad'} data-testid="dv-partner-verdict">Resultado de la comprobación de tu pareja: {partnerVerdict === 'ok' ? 'correcta' : partnerVerdict === 'bad' ? 'aún no coincide' : 'se agotó el tiempo'}.</p>}
            {(rows || busy || notice) && <h4>Tu resultado</h4>}
            {output}
            {verdict && <ul className={`dv-verdict ${verdict.ok ? 'ok' : 'bad'}`} data-testid="dv-verdict">{verdict.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
            {(solved || (team && partnerVerdict === 'ok')) && <button className="dv-primary" data-testid="dv-next" onClick={() => next(step === 'coop1' && !solitary ? 'coop2' : 'solo')}>{step === 'coop1' && !solitary ? 'INTERCAMBIAR ROLES →' : 'MI VARIANTE INDIVIDUAL →'}</button>}
          </div>
        )}

        {step === 'solo' && challenge && (
          <div className="dv-body" data-testid="dv-solo">
            <p className="dv-request"><b>{challenge.title}.</b> {challenge.request}</p>
            <p className="dv-hint">Intento autónomo: sin pistas ni explicaciones. Es una comprobación del navegador, no una nota.</p>
            <DataTable rows={soloData.products} />
            {editor()}
            {output}
            {verdict && <ul className={`dv-verdict ${verdict.ok ? 'ok' : 'bad'}`} data-testid="dv-verdict">{verdict.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
            {solved && <button className="dv-primary" data-testid="dv-next" onClick={() => { go('done'); }}>VER QUÉ CAMBIÓ EN EL CAFÉ →</button>}
          </div>
        )}

        {step === 'done' && (
          <div className="dv-body dv-done" data-testid="dv-done">
            <div className="dv-cafe lit" aria-label="Café Lúmen con las luces de reposición encendidas"><span className="dv-sign">CAFÉ LÚMEN · INVENTARIO AL DÍA</span><div className="dv-lamps">{[0, 1, 2, 3].map((i) => <i key={i} style={{ animationDelay: `${i * 0.25}s` }} />)}</div></div>
            <div className="dv-npc"><img src={tiaSprite} alt="Tía Pixel" /><blockquote><b>Tía Pixel</b><p>“Ya veo la pizarra: {canonicalDataset.products.filter((p) => p.stock === 0).map((p) => p.name).join(' y ')} están agotados. Esta noche repongo. Gracias por enseñarme a preguntar.”</p></blockquote></div>
            <p className="dv-hint">Tu avance de historia quedó guardado. Tus intentos quedaron como práctica <b>no evaluada</b>: nada de esto concede dominio ni cambia la campaña.</p>
            <button className="dv-primary" data-testid="dv-finish" onClick={onClose}>VOLVER AL CAFÉ</button>
          </div>
        )}
      </section>
    </div>
  );
}
