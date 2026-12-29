import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import eco from '../assets/nullcity-eco.png';
import nova from '../assets/nova-technician.webp';
import pet from '../assets/nullcity-pet.png';
import tia from '../assets/tia-pixel.webp';
import { explainError } from '../datavault/quest';
import { SqlSandbox } from '../datavault/sandboxClient';
import { playCue, playLight } from '../game/soundtrack';
import { compareRows, type Row } from '../labs/sqlChallenges';
import { Code, Editor } from './Editor';
import { ReactGlass } from './ReactGlass';
import { Scene, hasScene } from './Scenes';
import { TraceForm } from './TraceForm';
import { TryInput } from './TryInput';
import { checkReal } from './java/check';
import { JavaStopped, javaIsEasy, runJava } from './java/client';
import {
  joined,
  judgeCode,
  judgeGap,
  judgeTrace,
  shuffled,
  termFits,
  traceAnswers,
  type Light,
  type Verdict,
} from './judge';
import type { District, Level, SqlTask, Task, TermTask, WebTask } from './types';

const NAMES = { bit: 'Bit', nova: 'Nova', tia: 'Tía Pixel', eco: 'Eco' } as const;
const idle = (t: Task): Light[] => {
  const names =
    t.k === 'code'
      ? t.cases.map((c) => c.label)
      : t.k === 'web'
        ? t.checks.map((c) => c.label)
        : t.k === 'trace'
          ? t.cases.map((c) => c.label)
          : t.k === 'gap'
            ? t.gaps.map((_, i) => `Hueco ${i + 1}`)
            : t.k === 'order'
              ? t.lines.map((_, i) => `Paso ${i + 1}`)
              : t.k === 'term'
                ? t.steps.map((_, i) => `Paso ${i + 1}`)
                : t.k === 'sql'
                  ? ['Tu pregunta']
                  : ['Tu respuesta'];
  return names.map((label) => ({ label, on: false, got: '', want: '' }));
};
/** La única imagen de los retos: va dentro de la página, que no puede pedir nada a la red. */
const ROSA = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><path d="M36 40v30" stroke="#3f9d6a" stroke-width="5"/><circle cx="36" cy="26" r="18" fill="#e0456f"/><circle cx="36" cy="26" r="8" fill="#ff9fb8"/></svg>')}`;
/** Lo que se había escrito, mientras dure la visita: cerrar por accidente no borra nada. */
const drafts = new Map<string, string>();
/** Pantalla chica: se lee y se escribe en una columna, y el teclado no debe saltar solo. */
const small = () =>
    matchMedia('(max-width:900px) and (orientation:portrait),(max-width:600px),(max-height:500px)').matches,
  fingers = () => matchMedia('(pointer:coarse)').matches;
const rowText = (r?: Row) =>
  r
    ? Object.values(r)
        .map((v) => String(v ?? '—'))
        .join(' · ')
    : 'nada';

type Props = {
  district: District;
  level: Level;
  played: boolean;
  /** Un solo reto para recordar: la explicación empieza cerrada. */ review?: boolean;
  onWin: (misses: number) => void;
  onNext: () => void;
  onMap: () => void;
  last: boolean;
};
/** Un nivel: a un lado el edificio que se enciende, al otro lo que hay que escribir. */
export function LevelPlayer({ district, level, played, review, onWin, onNext, onMap, last }: Props) {
  const [at, setAt] = useState(0),
    task = level.tasks[at],
    key = `${level.id}.${at}`;
  const [text, setText] = useState(''),
    [gaps, setGaps] = useState<string[]>([]),
    [picked, setPicked] = useState<number[]>([]),
    [tried, setTried] = useState<number[]>([]),
    [step, setStep] = useState(0),
    [log, setLog] = useState<{ cmd: string; out: string; bad?: boolean }[]>([]);
  // El resultado lleva el nombre de su reto: al cambiar de reto, el anterior deja de existir en ese mismo dibujo.
  const [result, setResult] = useState<{ key: string; v: Verdict } | null>(null),
    verdict = result?.key === key ? result.v : null,
    setVerdict = useCallback((v: Verdict | null) => setResult(v && { key, v }), [key]);
  const [busy, setBusy] = useState(false),
    [hints, setHints] = useState(0),
    [misses, setMisses] = useState(0),
    [shown, setShown] = useState(false),
    [run, setRun] = useState(0),
    [done, setDone] = useState(false);
  const [tables, setTables] = useState<Record<string, Row[]>>({});
  const focus = useRef<HTMLElement | null>(null),
    next = useRef<HTMLButtonElement>(null),
    box = useRef<SqlSandbox | null>(null),
    frame = useRef<HTMLIFrameElement>(null),
    top = useRef<HTMLDivElement>(null),
    scene = useRef<HTMLElement>(null);
  // Java de verdad: segunda opinión cuando el juego dice que no, o cuando se pide. Su respuesta solo vale para el texto que revisó.
  const [java, setJava] = useState<{ key: string; code: string; state: 'busy' | 'ok' | 'no'; say: string } | null>(
      null,
    ),
    now = useRef({ key, text });
  now.current = { key, text };
  const solved = Boolean(verdict?.ok),
    stumbles = useRef(0);
  const mix = useMemo(
    () => shuffled(task.k === 'order' ? task.lines.length : task.k === 'pick' ? task.options.length : 1),
    [task],
  );
  const fresh = useMemo(
    () =>
      task.k === 'code'
        ? task.start
        : task.k === 'web'
          ? task.edit === 'html'
            ? task.html
            : (task.css ?? '')
          : task.k === 'sql'
            ? (task.start ?? '')
            : '',
    [task],
  );

  useEffect(
    () => () => {
      box.current?.dispose();
      box.current = null;
    },
    [],
  );
  useLayoutEffect(() => {
    setText(drafts.get(key) ?? fresh);
    setGaps([]);
    setPicked([]);
    setTried([]);
    setStep(0);
    setLog([]);
    setVerdict(null);
    setHints(0);
    setMisses(0);
    setShown(false);
    setDone(false);
    top.current?.scrollTo({ top: 0 });
    top.current?.parentElement?.scrollTo({ top: 0 });
    if (task.k !== 'sql') return;
    let live = true;
    setTables({});
    void (async () => {
      for (const [, name] of task.setups[0].matchAll(/CREATE TABLE (\w+)/g)) {
        const r = await ask(task, `SELECT * FROM ${name} ORDER BY id LIMIT 12`);
        if (live && r.ok) setTables((t) => ({ ...t, [name]: r.rows }));
      }
    })().catch(() => {
      /* la tabla ayuda, pero no es indispensable */
    });
    return () => {
      live = false;
    };
  }, [key, task, fresh, setVerdict]);
  useLayoutEffect(() => {
    if (solved) next.current?.focus({ preventScroll: true });
    else if (!fingers()) focus.current?.focus({ preventScroll: true });
  }, [solved, key, step]);
  // En una columna las luces quedan debajo del editor: al encender, se acercan solas.
  useEffect(() => {
    if (run && small())
      scene.current?.scrollIntoView({
        block: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  }, [run]);

  const ask = (t: SqlTask, q: string) => (box.current ??= new SqlSandbox()).run(t.setups[0], q);
  const settle = useCallback(
    (v: Verdict) => {
      setVerdict(v);
      setRun((n) => n + 1);
      let lit = 0;
      v.lights.forEach((l, i) => {
        if (l.on) playLight(lit++, i * 0.14);
      });
      if (!v.ok) {
        stumbles.current++;
        setMisses((m) => m + 1);
        if (!lit) playCue('tick');
        return;
      }
      window.setTimeout(() => [0, 2, 4].forEach((n, i) => playLight(3 + n, i * 0.07)), v.lights.length * 140);
      if (at + 1 === level.tasks.length) {
        setDone(true);
        onWin(stumbles.current);
      }
    },
    [at, level, onWin, setVerdict],
  );
  const flat = (ok: boolean, say: string): Verdict => ({
    ok,
    say,
    lights: [{ label: 'Tu respuesta', on: ok, got: ok ? 'correcta' : 'otra vez', want: '' }],
  });

  const runSql = async (t: SqlTask) => {
    const got = await ask(t, text);
    if (!got.ok) {
      const all = Object.keys(tables);
      return {
        ok: false,
        say: explainError(
          got.error,
          [...new Set(all.flatMap((n) => Object.keys(tables[n][0] ?? {})))].join(', ') || 'las de la tabla',
          all.join(' y ') || t.table,
        ),
        lights: idle(t),
      };
    }
    const want = await ask(t, t.ref);
    if (!want.ok) throw new Error(want.error);
    const n = Math.min(10, Math.max(got.rows.length, want.rows.length, 1)),
      lights = Array.from({ length: n }, (_, i): Light => ({
        label: `Fila ${i + 1}`,
        on: Boolean(got.rows[i] && want.rows[i]) && rowText(got.rows[i]) === rowText(want.rows[i]),
        got: rowText(got.rows[i]),
        want: rowText(want.rows[i]),
      }));
    const same = compareRows(got.rows, want.rows);
    if (!same.ok) return { ok: false, say: same.message, lights };
    const rest = await box.current!.validate(
      t.setups.map((sql, i) => ({ id: String(i), sql })),
      text,
      t.ref,
    );
    return rest.verdicts.every((v) => v.ok)
      ? { ok: true, say: t.win, lights }
      : {
          ok: false,
          say: 'Con estos datos sale, pero con otros fallaría. Escribe la condición, no los valores que ves.',
          lights,
        };
  };
  const page = (t: WebTask) =>
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>*{box-sizing:border-box}body{margin:0;padding:16px;font:16px system-ui;background:#0f1f1a;color:#eafff5}</style><style>${(t.edit === 'css' ? text : (t.css ?? '')).replace(/<\//g, '<\\/')}</style></head><body>${(t.edit === 'html' ? text : t.html).replaceAll('rosa.png', ROSA)}</body></html>`;
  const runWeb = async (t: WebTask): Promise<Verdict> => {
    const f = frame.current!;
    await new Promise<void>((ok) => {
      f.addEventListener('load', () => ok(), { once: true });
      f.srcdoc = `${page(t)}<!--${run}-->`;
    });
    const doc = f.contentDocument!,
      win = f.contentWindow!,
      lights = t.checks.map((c): Light => {
        let on = false;
        try {
          on = c.ok(doc, win);
        } catch {
          /* si falta algo, esa ventana queda apagada */
        }
        return { label: c.label, on, got: on ? 'listo' : 'falta', want: '' };
      }),
      off = lights.filter((l) => !l.on);
    return {
      ok: !off.length,
      say: off.length ? `Todavía falta: ${off.map((l) => l.label).join(', ')}.` : t.win,
      lights,
    };
  };
  const askJava = async (byHand: boolean, won: boolean) => {
    if (task.k !== 'code' || task.lang !== 'java') return;
    const code = text,
      same = () => now.current.key === key && now.current.text === code;
    setJava({
      key,
      code,
      state: 'busy',
      say: 'Java real lo está revisando… La primera vez se descarga y tarda un poco.',
    });
    try {
      const v = await checkReal(task, code, runJava);
      if (!same()) return;
      setJava({
        key,
        code,
        state: v.ok ? 'ok' : 'no',
        say: v.ok
          ? 'Java real lo compiló y da lo que hace falta.'
          : v.javac
            ? `javac dice: ${v.javac}`
            : `Java real: ${v.say}`,
      });
      if (v.ok && !won) {
        if (!byHand) {
          stumbles.current--;
          setMisses((m) => Math.max(0, m - 1));
        }
        settle(v);
      }
    } catch (e) {
      if (same())
        setJava(
          e instanceof JavaStopped && e.why === 'loop'
            ? { key, code, state: 'no', say: 'Java real lo detuvo: el programa no termina. Revisa el ciclo.' }
            : byHand
              ? {
                  key,
                  code,
                  state: 'no',
                  say: 'Java real no pudo abrirse en este equipo. El juego sigue igual sin él.',
                }
              : null,
        );
    }
  };
  const submit = async () => {
    if (busy || solved) return;
    setBusy(true);
    try {
      if (task.k === 'code') {
        await new Promise((r) => setTimeout(r));
        const v = judgeCode(task, text);
        settle(v);
        if (!v.ok && task.lang === 'java' && v.lights.some((l) => !l.on) && javaIsEasy()) void askJava(false, false);
      } else if (task.k === 'gap') settle(judgeGap(task, gaps));
      else if (task.k === 'trace') settle(judgeTrace(task, gaps));
      else if (task.k === 'sql') {
        if (text.trim()) settle(await runSql(task));
      } else if (task.k === 'web') settle(await runWeb(task));
      else if (task.k === 'order') {
        const lights = task.lines.map((_, i): Light => ({
            label: `Paso ${i + 1}`,
            on: picked[i] === i,
            got: picked[i] === i ? 'en su lugar' : 'otro va aquí',
            want: '',
          })),
          first = lights.findIndex((l) => !l.on);
        settle({
          ok: first < 0,
          say:
            first < 0
              ? task.win
              : `Hasta el paso ${first} vas bien. Revisa el ${first + 1}.`.replace(
                  'Hasta el paso 0 vas bien. Revisa el 1.',
                  'El primero no es ese. ¿Qué hace falta antes que todo?',
                ),
          lights,
        });
      }
    } catch {
      setVerdict({ ok: false, say: 'La terminal parpadeó. Vuelve a intentarlo.', lights: idle(task) });
    } finally {
      setBusy(false);
    }
  };
  const choose = (i: number) => {
    if (solved || task.k !== 'pick') return;
    if (i !== task.ok) setTried((t) => [...t, i]);
    settle(flat(i === task.ok, i === task.ok ? task.win : task.options[i][1]!));
  };
  const touch = (i: number) => {
    if (solved || task.k !== 'bug') return;
    if (i !== task.bad) setTried((t) => [...t, i]);
    settle(flat(i === task.bad, i === task.bad ? task.win : task.miss));
  };
  const type = (t: TermTask) => {
    const cmd = text.trim();
    if (!cmd || solved) return;
    const ok = termFits(t, step, cmd);
    setText('');
    setLog((l) => [
      ...l,
      {
        cmd,
        out: ok ? t.steps[step].out : `Eso no hace lo que buscamos: ${t.steps[step].goal.toLowerCase()}.`,
        bad: !ok,
      },
    ]);
    const doneNow = step + (ok ? 1 : 0),
      all = doneNow === t.steps.length;
    settle({
      ok: all,
      say: all ? t.win : ok ? 'Eso es. Sigue con el próximo paso.' : 'Todavía no. Revisa el comando y sus partes.',
      lights: t.steps.map((_, i) => ({
        label: `Paso ${i + 1}`,
        on: i < doneNow,
        got: i < doneNow ? 'hecho' : 'pendiente',
        want: '',
      })),
    });
    if (ok) {
      setStep(Math.min(doneNow, t.steps.length - 1));
      if (!all) {
        stumbles.current--;
        setMisses((m) => Math.max(0, m - 1));
      }
    }
  };
  const answer =
    task.k === 'term'
      ? task.steps[step].sample
      : task.k === 'trace'
        ? traceAnswers(task)
            .map((a, i) => `${task.cases[i].label}  →  ${a}`)
            .join('\n')
        : task.k === 'gap'
          ? task.gaps.map((g) => String(g[0])).join('   ·   ')
          : task.k === 'order'
            ? task.lines.join('\n')
            : 'ref' in task
              ? task.ref
              : '';
  const forward = () => {
    if (at + 1 < level.tasks.length) setAt(at + 1);
    else onNext();
  };
  const write = (v: string) => {
    setText(v);
    drafts.set(key, v);
    if (verdict && !verdict.ok) setVerdict(null);
  };
  const lights = verdict?.lights ?? idle(task),
    lang =
      task.k === 'code'
        ? task.lang
        : task.k === 'sql'
          ? 'sql'
          : task.k === 'gap' || task.k === 'bug' || task.k === 'trace'
            ? task.lang
            : task.k === 'web'
              ? 'html'
              : district.n >= 13 && district.n !== 18 && district.n !== 19 && district.n !== 20
                ? 'js'
                : 'java';
  const learnLang =
    district.n === 9 || (district.n === 12 && task.k === 'sql')
      ? 'sql'
      : district.n === 13
        ? 'html'
        : [10, 14, 15, 16, 17, 21, 22].includes(district.n)
          ? 'js'
          : 'java';
  const opinion = java?.key === key && java.code === text ? java : null;
  const who = district.who,
    live = task.k === 'code' ? task.react : undefined,
    glass = task.k === 'web' || Boolean(live);

  return (
    <div
      className={`ac-level ${solved ? 'won' : ''} ${done ? 'done' : ''}`}
      style={{ '--hue': district.hue } as React.CSSProperties}
    >
      <section ref={scene} className="ac-scene" aria-label="El edificio">
        <div className="ac-stars" aria-hidden="true" />
        <div className="ac-far" aria-hidden="true" />
        {hasScene(district.n) ? (
          <Scene
            n={district.n}
            name={level.name}
            lights={lights}
            ran={Boolean(verdict)}
            run={run}
            lit={done || played || solved}
          />
        ) : (
          <div className={`ac-building ${glass ? 'glass' : ''}`}>
            <span className={`ac-sign ${done || played ? 'on' : ''}`}>{level.name}</span>
            {!glass && (
              <span className="ac-floors" aria-hidden="true">
                {Array.from({ length: 5 }, (_, f) => (
                  <i key={f} style={{ '--f': f } as React.CSSProperties} />
                ))}
              </span>
            )}
            {task.k === 'web' && (
              <div
                className="ac-frame"
                style={
                  {
                    '--w': `${task.width ?? 560}px`,
                    '--s': (task.width ?? 560) <= 400 ? 0.8 : innerWidth < 420 ? 0.5 : 0.62,
                  } as React.CSSProperties
                }
              >
                <iframe ref={frame} title="Tu página" sandbox="allow-same-origin" srcDoc={page(task)} />
              </div>
            )}
            {live && task.k === 'code' && (
              <div className="ac-frame ac-alive" style={{ '--w': '480px', '--s': 0.8 } as React.CSSProperties}>
                <ReactGlass key={key} code={joined(task, text)} show={live.show} net={live.net} />
              </div>
            )}
            <ul key={run} data-testid="ac-lights">
              {lights.map((l, i) => (
                <li
                  key={i}
                  className={verdict ? (l.on ? 'on' : 'off') : undefined}
                  data-on={l.on}
                  style={{ '--i': i } as React.CSSProperties}
                >
                  <b>{l.label}</b>
                  {verdict && l.got && <span title={l.got}>{l.got}</span>}
                </li>
              ))}
            </ul>
            <i className="ac-door" aria-hidden="true" />
          </div>
        )}
        <div className="ac-street" aria-hidden="true" />
        {done && (
          <div className="ac-sparks" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => (
              <i key={i} style={{ '--n': i } as React.CSSProperties} />
            ))}
          </div>
        )}
      </section>
      <div className="ac-side" ref={top}>
        <div className="ac-say">
          {who === 'bit' || who === 'eco' ? (
            <span
              className={`ac-face ${who}`}
              style={{ backgroundImage: `url(${who === 'bit' ? pet : eco})` }}
              aria-hidden="true"
            />
          ) : (
            <img className="ac-face" src={who === 'nova' ? nova : tia} alt="" />
          )}
          <div>
            <b>{NAMES[who]}</b>
            <p>{level.say}</p>
          </div>
        </div>
        <details
          className="ac-learn"
          open={(at === 0 && !review && !matchMedia('(max-height:500px)').matches) || undefined}
          key={`${level.id}-${at}`}
        >
          <summary>Lo que necesitas saber</summary>
          <p>{level.learn.text}</p>
          <pre>
            <Code code={level.learn.code} lang={learnLang} />
          </pre>
        </details>
        <div className="ac-task">
          <small>
            {review
              ? 'Repaso: intenta recordarlo antes de abrir la explicación'
              : `Reto ${at + 1} de ${level.tasks.length}`}
          </small>
          <h3>{task.task}</h3>
          {task.k === 'sql' && (
            <div className="ac-tables">
              {Object.entries(tables).map(([name, rows]) => (
                <div className="ac-table" key={name} tabIndex={0} role="region" aria-label={`Tabla ${name}`}>
                  <table>
                    <caption>{name}</caption>
                    <thead>
                      <tr>
                        {Object.keys(rows[0] ?? {}).map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          {Object.values(r).map((v, j) => (
                            <td key={j}>{String(v)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
          {task.k === 'code' && task.before && (
            <pre className="ac-given" aria-label="Ya está escrito">
              <Code code={task.before} lang={task.lang} />
            </pre>
          )}
          {task.k === 'web' && task.edit === 'css' && (
            <pre className="ac-given" aria-label="La página">
              <Code code={task.html} lang="html" />
            </pre>
          )}
          {(task.k === 'code' || task.k === 'sql' || task.k === 'web') && (
            <Editor
              value={text}
              lang={task.k === 'web' ? task.edit : lang}
              bad={verdict && !verdict.ok ? verdict.line : undefined}
              disabled={solved}
              onChange={write}
              onRun={() => void submit()}
              inputRef={(el) => {
                focus.current = el;
              }}
            />
          )}
          {task.k === 'code' && task.lang === 'java' && text.trim() && (
            <button
              className="ac-javac"
              data-testid="ac-javac"
              disabled={opinion?.state === 'busy'}
              onClick={() => void askJava(true, solved)}
            >
              Compilar con Java real
            </button>
          )}
          {opinion && (
            <p className={`ac-java ${opinion.state}`} role="status" data-testid="ac-java">
              {opinion.say}
            </p>
          )}
          {task.k === 'code' && task.lang === 'java' && /System\s*\.\s*in\b/.test(joined(task, task.ref)) && (
            <TryInput key={key} task={task} code={text} />
          )}
          {task.k === 'trace' && (
            <TraceForm
              task={task}
              values={gaps}
              lights={verdict?.lights}
              solved={solved}
              onRun={() => void submit()}
              onChange={(v) => {
                setGaps(v);
                if (verdict && !verdict.ok) setVerdict(null);
              }}
              inputRef={(el) => {
                focus.current = el;
              }}
            />
          )}
          {task.k === 'gap' && (
            <form
              className="ac-gaps"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <pre>
                {task.code.split('___').map((part, i) => (
                  <span key={i}>
                    <Code code={part} lang={task.lang} />
                    {i < task.gaps.length && (
                      <input
                        ref={
                          i
                            ? undefined
                            : (el) => {
                                focus.current = el;
                              }
                        }
                        data-testid={`ac-gap-${i}`}
                        aria-label={`Hueco ${i + 1}`}
                        className={verdict ? (verdict.lights[i].on ? 'ok' : 'no') : undefined}
                        readOnly={solved}
                        style={{ width: `${Math.max(6, (gaps[i] ?? '').length + 2)}ch` }}
                        value={gaps[i] ?? ''}
                        spellCheck={false}
                        autoCapitalize="off"
                        autoCorrect="off"
                        autoComplete="off"
                        maxLength={60}
                        onChange={(e) => {
                          const v = e.target.value;
                          setGaps((g) => task.gaps.map((_, j) => (j === i ? v : (g[j] ?? ''))));
                          if (verdict && !verdict.ok) setVerdict(null);
                        }}
                      />
                    )}
                  </span>
                ))}
              </pre>
              <button type="submit" hidden />
            </form>
          )}
          {task.k === 'pick' && (
            <>
              {task.code && (
                <pre className="ac-given">
                  <Code code={task.code} lang={lang} />
                </pre>
              )}
              <div className="ac-options" role="group" aria-label="Opciones">
                {mix.map((i, n) => (
                  <button
                    key={i}
                    ref={
                      n
                        ? undefined
                        : (el) => {
                            focus.current = el;
                          }
                    }
                    data-testid={`ac-option-${i}`}
                    className={solved && i === task.ok ? 'ok' : tried.includes(i) ? 'no' : undefined}
                    disabled={solved || tried.includes(i)}
                    onClick={() => choose(i)}
                  >
                    {task.options[i][0]}
                  </button>
                ))}
              </div>
            </>
          )}
          {task.k === 'bug' && (
            <div className="ac-bug" role="group" aria-label="Líneas de código">
              {task.lines.map((l, i) =>
                l.trim() ? (
                  <button
                    key={i}
                    ref={
                      i
                        ? undefined
                        : (el) => {
                            focus.current = el;
                          }
                    }
                    data-testid={`ac-line-${i}`}
                    className={solved && i === task.bad ? 'ok' : tried.includes(i) ? 'no' : undefined}
                    disabled={solved || tried.includes(i)}
                    onClick={() => touch(i)}
                  >
                    <i>{i + 1}</i>
                    <Code code={l} lang={task.lang} />
                  </button>
                ) : (
                  <br key={i} />
                ),
              )}
            </div>
          )}
          {task.k === 'order' && (
            <div className="ac-order">
              <ol aria-label="Tu orden">
                {picked.map((i) => (
                  <li key={i}>
                    <button
                      disabled={solved}
                      aria-label={`Quitar: ${task.lines[i]}`}
                      onClick={() => {
                        setPicked((p) => p.filter((x) => x !== i));
                        setVerdict(null);
                      }}
                    >
                      <Code code={task.lines[i]} lang={lang} />
                    </button>
                  </li>
                ))}
              </ol>
              <div role="group" aria-label="Por acomodar">
                {mix
                  .filter((i) => !picked.includes(i))
                  .map((i, n) => (
                    <button
                      key={i}
                      ref={
                        n
                          ? undefined
                          : (el) => {
                              focus.current = el;
                            }
                      }
                      data-testid={`ac-piece-${i}`}
                      onClick={() => {
                        setPicked((p) => [...p, i]);
                        setVerdict(null);
                        playCue('tick');
                      }}
                    >
                      <Code code={task.lines[i]} lang={lang} />
                    </button>
                  ))}
              </div>
            </div>
          )}
          {task.k === 'term' && (
            <div className="ac-term">
              <div role="log">
                {log.map((l, i) => (
                  <div key={i} className={l.bad ? 'bad' : undefined}>
                    <b>$ {l.cmd}</b>
                    {l.out && <pre>{l.out}</pre>}
                  </div>
                ))}
              </div>
              {!solved && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    type(task);
                  }}
                >
                  <p>
                    {step + 1}. {task.steps[step].goal}
                  </p>
                  <label>
                    ${' '}
                    <input
                      ref={(el) => {
                        focus.current = el;
                      }}
                      data-testid="ac-term"
                      aria-label="Comando"
                      value={text}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      maxLength={200}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </label>
                </form>
              )}
            </div>
          )}
          {!solved && hints > 0 && task.hints && (
            <ul className="ac-hints">
              {task.hints.slice(0, hints).map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}
          {shown && !solved && (
            <pre className="ac-given" aria-label="Una forma de hacerlo">
              <Code code={answer} lang={lang} />
            </pre>
          )}
        </div>
        <footer className="ac-actions">
          {verdict && (
            <p className={`ac-verdict ${solved ? 'ok' : 'no'}`} role="status" data-testid="ac-say">
              {verdict.say}
            </p>
          )}
          {solved ? (
            <button ref={next} className="main" data-testid="ac-next" onClick={forward}>
              {at + 1 < level.tasks.length
                ? 'Siguiente reto'
                : last
                  ? 'Ver la ciudad'
                  : review
                    ? 'Siguiente repaso'
                    : 'Siguiente nivel'}
            </button>
          ) : (
            ['code', 'sql', 'web', 'gap', 'trace', 'order'].includes(task.k) && (
              <button
                className="main"
                data-testid="ac-run"
                disabled={
                  busy ||
                  (task.k === 'order' && picked.length < task.lines.length) ||
                  ((task.k === 'gap' || task.k === 'trace') && !gaps.some((g) => g.trim()))
                }
                onClick={() => void submit()}
              >
                {busy ? 'Pensando…' : 'Encender'}
              </button>
            )
          )}
          {!solved && task.hints && hints < task.hints.length && (
            <button data-testid="ac-hint" onClick={() => setHints(hints + 1)}>
              {hints ? 'Otra pista' : 'Pista'}
            </button>
          )}
          {!solved && answer && misses >= 3 && !shown && (
            <button
              data-testid="ac-show"
              onClick={() => {
                stumbles.current += 3;
                setShown(true);
              }}
            >
              Enséñame cómo
            </button>
          )}
          {!solved && (task.k === 'code' || task.k === 'web') && text !== fresh && (
            <button onClick={() => write(fresh)}>Empezar de nuevo</button>
          )}
          {done && !last && <button onClick={onMap}>Ver la ciudad</button>}
        </footer>
      </div>
    </div>
  );
}
