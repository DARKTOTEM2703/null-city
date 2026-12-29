import { useEffect, useMemo, useState } from 'react';
import { activityLabel, bootSequence, type ActivityKind } from '../content/bootSequence';
import bootMissions from '../content/boot-missions.json';
import { bootGuides } from '../content/boot-guide';
import './boot-sequence.css';
import { call } from '../api';
import { CodeSymbolBar } from '../components/CodeSymbolBar';

const intervals = [1, 3, 7, 14, 30];
const sceneBeats = [
  {
    speaker: 'Tu pareja',
    line: 'Si la terminal vuelve a hablar, el barrio sabrá que seguimos aquí.',
    aside: 'La lluvia chispea sobre el teclado. Nova mantiene abierta la línea.',
  },
  {
    speaker: 'Tu pareja',
    line: 'El relé no necesita magia; necesita datos claros y alguien que los cuide.',
    aside: 'Una luz ámbar late al ritmo de la energía que falta.',
  },
  {
    speaker: 'Tu pareja',
    line: 'Reviso los casos límite. Tú calcula; luego cambiamos de silla.',
    aside: 'Dos rutas aparecen en el mapa holográfico: revisar y construir.',
  },
  {
    speaker: 'Nova',
    line: 'Las señales llegan con ruido. Conserva el mensaje y dale un formato legible.',
    aside: 'Los letreros mojados parpadean, esperando una voz consistente.',
  },
  {
    speaker: 'Tu pareja',
    line: 'Yo pruebo nombres con espacios. Avísame qué espera la consola.',
    aside: 'La otra estación queda lista para revisar cada entrada.',
  },
  {
    speaker: 'Ambos',
    line: 'Una persona programa, la otra pregunta. La decisión final la podemos explicar los dos.',
    aside: 'El relé sigue apagado por ahora; esta misión aún espera pruebas reales.',
  },
];
type SessionProgress = { district: number; level: number; completed: boolean };
type ReviewRecord = { stage: number; due: string; seen: number; remembered: number };
type ReviewMap = Record<string, ReviewRecord>;
type RoleSlot = 'owner' | 'guest';

export function BootSequence({
  playerId,
  token,
  roleSlot,
  peerConnected,
  maxLevels = 6,
}: {
  playerId: string;
  token: string;
  roleSlot: RoleSlot;
  peerConnected: boolean;
  maxLevels?: number;
}) {
  const tutorialKey = `boot-welcome:${playerId}`;
  const [tutorialStep, setTutorialStep] = useState<number | null>(() =>
    localStorage.getItem(tutorialKey) === 'done' ? null : 0,
  );
  const [levelIndex, setLevelIndex] = useState(0),
    [guideStep, setGuideStep] = useState(0),
    [traceOpen, setTraceOpen] = useState(false),
    [walkPrediction, setWalkPrediction] = useState(''),
    [microDraft, setMicroDraft] = useState(''),
    [microReviewed, setMicroReviewed] = useState(false),
    [autonomousMode, setAutonomousMode] = useState(false),
    [englishIndex, setEnglishIndex] = useState(() =>
      Math.max(0, Math.min(5, Number(localStorage.getItem(`boot-english-level:${playerId}`) || 0))),
    ),
    [activity, setActivity] = useState<ActivityKind>('write'),
    [source, setSource] = useState(''),
    [prediction, setPrediction] = useState(''),
    [hintsUsed, setHintsUsed] = useState(0),
    [showTranslations, setShowTranslations] = useState(false),
    [progress, setProgress] = useState<SessionProgress[]>([]),
    [practiceMessage, setPracticeMessage] = useState(''),
    [review, setReview] = useState<ReviewMap>(() => loadReview(playerId));
  const level = bootSequence[levelIndex],
    guide = bootGuides[level.id],
    step = guide.steps[guideStep],
    englishLevel = bootSequence[englishIndex],
    active = level.activities.find((x) => x.kind === activity)!,
    mission = bootMissions[level.id as keyof typeof bootMissions];
  const editorKey = `boot-java-draft:${playerId}:${level.id}:${activity}`;
  const oldProgress = progress.find((x) => x.district === 1 && x.level === levelIndex + 1 && x.completed);
  const programmer = roleSlot === 'owner' ? levelIndex % 2 === 0 : levelIndex % 2 === 1;
  const due = useMemo(
    () => Object.entries(review).filter(([, r]) => r.due <= new Date().toISOString().slice(0, 10)),
    [review],
  );
  const hintKey = `boot-hints-used:${playerId}:${level.id}:${activity}`;
  const microKey = `boot-micro:${playerId}:${level.id}`,
    walkKey = `boot-walk-prediction:${playerId}:${level.id}:${guideStep}`;
  const welcome = [
    {
      title: 'No necesitas saber programar',
      body: 'Java es una forma precisa de dar instrucciones. Puedes equivocarte, volver atrás y pedir una pista. Hoy no hay nota ni cuenta regresiva.',
      action: 'SIGUIENTE',
    },
    {
      title: 'Mira cómo avanza una instrucción',
      body: 'Lee un paso corto y predice qué crees que ocurrirá. Después puedes revelar la explicación. El resultado es un ejemplo escrito, no una compilación.',
      action: 'VER CÓMO APRENDO',
    },
    {
      title: 'Prueba con una línea pequeña',
      body: 'Escribe una sola idea en el espacio de práctica. El borrador es tuyo y puedes cambiarlo. El botón de revisar solo confirma que te detuviste a pensar; no aprueba Java.',
      action: 'PROBAR ESCRITURA',
    },
    {
      title: 'Aprender en pareja es turnarse',
      body: 'Una persona escribe y la otra pregunta o revisa. En el siguiente nivel cambian de rol. Ambos tendrán que poder explicar y resolver cada idea por su cuenta.',
      action: 'EMPEZAR JUNTOS',
    },
  ];
  const finishWelcome = () => {
    localStorage.setItem(tutorialKey, 'done');
    setTutorialStep(null);
  };
  useEffect(() => {
    setSource(localStorage.getItem(editorKey) || '');
    setPrediction('');
    setHintsUsed(Number(localStorage.getItem(hintKey) || 0));
    setGuideStep(0);
    setTraceOpen(false);
    setMicroDraft(localStorage.getItem(microKey) || '');
    setMicroReviewed(false);
    setAutonomousMode(false);
  }, [editorKey, hintKey, microKey]);
  useEffect(() => {
    setWalkPrediction(localStorage.getItem(walkKey) || '');
    setTraceOpen(false);
  }, [walkKey]);
  useEffect(() => {
    let cancelled = false;
    call('/api/progress', token)
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: SessionProgress[]) => {
        if (!cancelled) setProgress(rows);
      })
      .catch(() => {
        if (!cancelled) setProgress([]);
      });
    return () => {
      cancelled = true;
    };
  }, [playerId, token]);
  const changeLevel = (i: number) => {
    setLevelIndex(i);
    setActivity('write');
  };
  const saveDraft = (value: string) => {
    setSource(value);
    localStorage.setItem(editorKey, value);
  };
  const updateReview = (term: string, remembered: boolean) => {
    const old = review[term] || { stage: 0, due: '', seen: 0, remembered: 0 };
    const intervalIndex = remembered ? Math.min(intervals.length - 1, old.stage) : 0;
    const nextStage = remembered ? Math.min(intervals.length - 1, old.stage + 1) : 0;
    const date = new Date();
    date.setDate(date.getDate() + intervals[intervalIndex]);
    const next = {
      ...review,
      [term]: {
        stage: nextStage,
        due: date.toISOString().slice(0, 10),
        seen: old.seen + 1,
        remembered: old.remembered + (remembered ? 1 : 0),
      },
    };
    setReview(next);
    localStorage.setItem(`boot-english-review:${playerId}`, JSON.stringify(next));
  };
  const recordPractice = async () => {
    setMicroReviewed(true);
    setPracticeMessage('Guardando actividad…');
    try {
      const response = await call('/api/notebook/practice', token, {
        method: 'POST',
        json: {
          district: 1,
          level: levelIndex + 1,
          activity:
            activity === 'rebuild'
              ? 'rebuild'
              : activity === 'debug'
                ? 'debug'
                : activity === 'predict'
                  ? 'predict'
                  : activity === 'transfer'
                    ? 'transfer'
                    : 'write',
          concept: level.concepts[0] || '',
          hintsUsed,
        },
      });
      if (!response.ok) throw new Error();
      setPracticeMessage('Actividad registrada · sin evaluación ni aprobación académica.');
    } catch {
      setPracticeMessage('No se pudo guardar ahora; el borrador sigue local.');
    }
  };
  return (
    <section
      className="boot-sequence"
      data-autonomous={autonomousMode ? 'true' : 'false'}
      aria-labelledby="boot-sequence-title"
    >
      <header className="boot-head">
        <div>
          <small>// DISTRITO 01 · BOOT SEQUENCE · JAVA 21</small>
          <h2 id="boot-sequence-title">Aprende Java haciendo</h2>
          <p>
            {maxLevels === 1
              ? 'Una práctica breve dentro de la misión. Tu borrador e inglés son individuales.'
              : 'Seis misiones de consola que restauran servicios del barrio. Tu borrador, inglés y progreso son individuales.'}
          </p>
          <button
            type="button"
            className="boot-replay-welcome"
            data-testid="replay-welcome"
            onClick={() => setTutorialStep(0)}
          >
            VOLVER A VER LA BIENVENIDA
          </button>
        </div>
        <div className="sandbox-state" data-testid="java-evaluator-status">
          <b>●</b> EJECUCIÓN Java: DESACTIVADA
        </div>
      </header>
      {tutorialStep !== null && (
        <section
          className="boot-welcome"
          role="dialog"
          aria-modal="false"
          aria-labelledby="boot-welcome-title"
          data-testid="boot-welcome"
        >
          <div className="boot-overline">
            BIENVENIDA · PASO {tutorialStep + 1} DE {welcome.length}
          </div>
          <h3 id="boot-welcome-title">{welcome[tutorialStep].title}</h3>
          <p>{welcome[tutorialStep].body}</p>
          <div className="boot-welcome-progress" aria-label={`Paso ${tutorialStep + 1} de ${welcome.length}`}>
            {welcome.map((_, i) => (
              <i key={i} className={i <= tutorialStep ? 'current' : ''} />
            ))}
          </div>
          <div>
            <button
              type="button"
              data-testid="welcome-next"
              onClick={() =>
                tutorialStep === welcome.length - 1 ? finishWelcome() : setTutorialStep(tutorialStep + 1)
              }
            >
              {welcome[tutorialStep].action} →
            </button>
            <button type="button" data-testid="welcome-skip" onClick={finishWelcome}>
              LO HARÉ DESPUÉS
            </button>
          </div>
        </section>
      )}
      <div className="boot-levels" role="tablist" aria-label="Niveles de Boot Sequence">
        {bootSequence.slice(0, maxLevels).map((item, i) => {
          const recorded = progress.some((p) => p.district === 1 && p.level === i + 1 && p.completed);
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={i === levelIndex}
              data-testid={`boot-level-${i + 1}`}
              onClick={() => changeLevel(i)}
            >
              <b>{String(i + 1).padStart(2, '0')}</b>
              <span>{item.title}</span>
              <small>{recorded ? 'REGISTRO PREVIO · REVALIDAR' : 'PENDIENTE DE PRUEBA REAL'}</small>
            </button>
          );
        })}
      </div>
      <div className="boot-main">
        <div className="boot-lesson">
          <div className="boot-overline">{level.id} · MISIÓN NARRATIVA</div>
          <h3>{level.title}</h3>
          <p className="boot-mission">{level.mission}</p>
          <section className="boot-scene-card" data-testid="boot-scene-beat">
            <div className="boot-scene-art" aria-hidden="true">
              <span className="scene-rain">///</span>
              <span className="scene-relay">◉</span>
              <span className="scene-pair">
                ● <i>●</i>
              </span>
            </div>
            <div>
              <small>EN LA LLUVIA · {level.id}</small>
              <strong>{sceneBeats[levelIndex].speaker}</strong>
              <q>{sceneBeats[levelIndex].line}</q>
              <p>{sceneBeats[levelIndex].aside}</p>
            </div>
          </section>
          {!autonomousMode && (
            <section className="boot-walkthrough" data-testid="boot-walkthrough">
              <div className="boot-walk-head">
                <div>
                  <small>RECORRIDO GUIADO · NO EJECUTA JAVA</small>
                  <h4>{step.title}</h4>
                </div>
                <span>
                  PASO {guideStep + 1} / {guide.steps.length}
                </span>
              </div>
              <pre className="walk-code" aria-live="polite">
                {step.code}
              </pre>
              <p>{step.explanation}</p>
              <p className="walk-notice">{step.notice}</p>
              {step.output && (
                <div className="walk-prediction">
                  <label>
                    Antes de ver el resultado, ¿qué esperas?{' '}
                    <textarea
                      aria-label="Predicción del recorrido"
                      value={walkPrediction}
                      onChange={(e) => {
                        setWalkPrediction(e.target.value);
                        localStorage.setItem(walkKey, e.target.value);
                      }}
                      placeholder="Escribe lo que crees que ocurrirá"
                    />
                  </label>
                  <button type="button" onClick={() => setTraceOpen((v) => !v)}>
                    {traceOpen ? 'OCULTAR RESULTADO' : 'MOSTRAR RESULTADO DEL EJEMPLO'}
                  </button>
                  {traceOpen && <output aria-live="polite">{step.output}</output>}
                </div>
              )}
              <div className="walk-controls">
                <button
                  type="button"
                  disabled={guideStep === 0}
                  onClick={() => setGuideStep((x) => Math.max(0, x - 1))}
                >
                  ← PASO ANTERIOR
                </button>
                <button
                  type="button"
                  disabled={guideStep === guide.steps.length - 1}
                  onClick={() => setGuideStep((x) => Math.min(guide.steps.length - 1, x + 1))}
                >
                  SIGUIENTE PASO →
                </button>
              </div>
              <details className="syntax-glossary" data-testid="syntax-glossary">
                <summary>¿Qué significa cada palabra y símbolo?</summary>
                <div>
                  {guide.symbols.map((item) => (
                    <article key={item.token}>
                      <code>{item.token}</code>
                      <p>{item.meaning}</p>
                      <small>
                        Ejemplo: <code>{item.example}</code>
                      </small>
                    </article>
                  ))}
                </div>
              </details>
            </section>
          )}
          {!autonomousMode && (
            <>
              <section>
                <h4>Concepto desde cero</h4>
                <p>{level.explanation}</p>
                <div className="boot-example">
                  <small>EJEMPLO COMENTADO</small>
                  <pre>{level.example}</pre>
                </div>
              </section>
              <section className="boot-concepts">
                <h4>Hoy practicas</h4>
                <div>
                  {level.concepts.map((c) => (
                    <code key={c}>{c}</code>
                  ))}
                </div>
              </section>
              <section className="boot-world">
                <h4>Efecto visible al aprobar</h4>
                <p>{level.worldEffect}</p>
                <small>RECOMPENSA · {level.reward} · pendiente de validación</small>
              </section>
              {mission && (
                <section className="boot-mission-contract" data-testid="mission-blueprint">
                  <div className="boot-overline">CONTRATO DE MISIÓN · DISEÑO, NO APROBACIÓN</div>
                  <h4>Problema observable</h4>
                  <p>{mission.observableProblem}</p>
                  <h4>Reto manual e individual</h4>
                  <p>{mission.manualChallenge}</p>
                  <h4>Cooperación con roles</h4>
                  <p>
                    <b>Quien programa:</b> {mission.cooperativeActivity.roles.builder}
                  </p>
                  <p>
                    <b>Quien revisa:</b> {mission.cooperativeActivity.roles.reviewer}
                  </p>
                  <p>{mission.cooperativeActivity.communication}</p>
                  <h4>Prueba y efecto</h4>
                  <p>
                    {mission.validation.gate === 'disabled-until-authorized-isolation-and-SandboxAcceptance'
                      ? 'Compilación real bloqueada: falta aislamiento autorizado y SandboxAcceptance. No hay resultado de prueba ni recompensa simulados.'
                      : mission.validation.method}
                  </p>
                  <p>{mission.worldEffect.effect}</p>
                  <h4>Autonomía y revisión posterior</h4>
                  <p>{mission.individualActivity.task}</p>
                  <p>
                    Repaso diseñado para los días {mission.laterReview.intervalDays.join(', ')}; dominio pendiente de
                    múltiples variantes autónomas.
                  </p>
                  <p className="boot-interview">Pregunta de entrevista: {mission.interviewPrompt}</p>
                </section>
              )}
            </>
          )}
        </div>
        <div className="boot-practice">
          <div className="boot-practice-heading">
            <div className="boot-overline">
              PRÁCTICA INDIVIDUAL · {programmer ? 'TU ROL: PROGRAMADOR/A' : 'TU ROL: REVISOR/A'}
            </div>
            <button
              type="button"
              data-testid="autonomous-mode"
              aria-pressed={autonomousMode}
              onClick={() => setAutonomousMode((v) => !v)}
            >
              {autonomousMode ? 'SALIR DEL INTENTO AUTÓNOMO' : 'INTENTO AUTÓNOMO · SIN PISTAS'}
            </button>
          </div>
          {autonomousMode && (
            <p className="autonomous-note">
              Este intento es personal y sin ayudas visibles. No se compila ni acredita dominio mientras Java siga
              desactivado.
            </p>
          )}
          <p className="boot-role">{roleSlot === 'owner' ? level.roles.owner : level.roles.guest}</p>
          <div className="boot-activity-tabs" role="tablist" aria-label="Actividad de programación">
            {level.activities.map((item) => (
              <button
                role="tab"
                aria-selected={activity === item.kind}
                key={item.kind}
                onClick={() => setActivity(item.kind)}
              >
                {activityLabel[item.kind]}
              </button>
            ))}
          </div>
          <article className="boot-task">
            <h4>{active.title}</h4>
            <p>{active.instruction}</p>
            {active.starter && !autonomousMode && (
              <>
                <small>CÓDIGO CON ERRORES PARA REVISAR</small>
                <pre>{active.starter}</pre>
              </>
            )}
            {active.prediction && (
              <label>
                Predice la salida
                <textarea
                  aria-label="Predicción de salida"
                  value={prediction}
                  onChange={(e) => setPrediction(e.target.value)}
                  placeholder="Escribe tu predicción antes de programar"
                />
              </label>
            )}
            <label className="boot-editor-label">
              Main.java · editor manual
              <CodeSymbolBar
                data-testid="java-editor"
                aria-label="Editor Java Main.java"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={source}
                onChange={saveDraft}
                placeholder={
                  'public class Main {\n    public static void main(String[] args) {\n        // Escribe tu solución desde cero\n    }\n}'
                }
              />
            </label>
            <div className="boot-run-row">
              <button
                data-testid="java-run-disabled"
                disabled
                title="El evaluador no puede ejecutar código hasta verificar aislamiento del sistema."
              >
                COMPILAR Y VALIDAR · BLOQUEADO
              </button>
              <span>No se simula compilación ni se registra este nivel como terminado.</span>
            </div>
          </article>
          <section className="boot-micro" data-testid="boot-micro-practice" hidden={autonomousMode}>
            <div className="boot-overline">PRIMERA PRÁCTICA · UN PASO PEQUEÑO</div>
            <p>{guide.warmup}</p>
            <p>
              <b>Variante nueva:</b> {guide.variant}
            </p>
            <label>
              Tu intento escrito
              <CodeSymbolBar
                data-testid="boot-micro-editor"
                aria-label="Intento breve de escritura manual"
                autoComplete="off"
                spellCheck={false}
                value={microDraft}
                onChange={(value) => {
                  setMicroDraft(value);
                  localStorage.setItem(microKey, value);
                  setMicroReviewed(false);
                }}
                placeholder="Escribe una línea o fragmento pequeño..."
              />
            </label>
            <button type="button" onClick={() => void recordPractice()}>
              REVISÉ MI INTENTO
            </button>
            {microReviewed && (
              <p role="status">
                Bien por intentarlo. Comprueba el tipo de dato, los símbolos y el orden con la lista de revisión. Esto
                no valida ni completa el nivel. {practiceMessage}
              </p>
            )}
            <ul>
              {guide.selfCheck.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="boot-pair-prompt">
              <b>RETO DE PAREJA · CAMBIEN LOS ROLES</b>
              <p>{guide.pairPrompt}</p>
            </div>
          </section>
          <div className="boot-hints" hidden={autonomousMode}>
            <strong>PISTAS PROGRESIVAS · {hintsUsed} consultadas</strong>
            {level.hints.slice(0, Math.min(hintsUsed + 1, level.hints.length)).map((hint, i) => (
              <details
                key={hint}
                onToggle={(e) => {
                  if ((e.currentTarget as HTMLDetailsElement).open) {
                    const next = Number(localStorage.getItem(hintKey) || 0) + 1;
                    localStorage.setItem(hintKey, String(next));
                    setHintsUsed(next);
                  }
                }}
              >
                <summary>Pista {i + 1}</summary>
                <p>{hint}</p>
              </details>
            ))}
          </div>
          <div className="boot-progress-note" data-testid="java-level-status">
            {oldProgress
              ? 'Hay un registro previo; requiere revalidación con casos Java reales.'
              : 'Nivel pendiente: faltan compilación y casos ocultos verificados.'}
          </div>
        </div>
      </div>
      <section className="boot-english">
        <div>
          <div className="boot-overline">ENGLISH · REPASO INDIVIDUAL</div>
          <h3>Vocabulario que aparece en el trabajo · {englishLevel.englishBand}</h3>
          <p>
            El reto de Java no cambia con el idioma. Elige tu propio nivel de inglés y revisa traducción y contexto
            cuando lo necesites.
          </p>
          <div className="english-level-picker" aria-label="Dificultad de inglés independiente">
            {bootSequence.map((item, i) => (
              <button
                data-testid={`english-level-${i + 1}`}
                aria-pressed={englishIndex === i}
                key={item.id}
                onClick={() => {
                  setEnglishIndex(i);
                  localStorage.setItem(`boot-english-level:${playerId}`, String(i));
                }}
              >
                {item.englishBand} · {i + 1}
              </button>
            ))}
          </div>
        </div>
        <button onClick={() => setShowTranslations((v) => !v)}>
          {showTranslations ? 'OCULTAR TRADUCCIÓN' : 'MOSTRAR TRADUCCIÓN'}
        </button>
        <div className="english-terms">
          {englishLevel.english.map((word) => {
            const record = review[word.term];
            return (
              <article key={word.term}>
                <strong>{word.term}</strong>
                {showTranslations && (
                  <>
                    <span>{word.translation}</span>
                    <small>{word.dialogue}</small>
                  </>
                )}
                <div>
                  <button onClick={() => updateReview(word.term, true)}>LO RECUERDO</button>
                  <button onClick={() => updateReview(word.term, false)}>NECESITO REPASO</button>
                </div>
                {record && (
                  <small>
                    Repaso: {record.due} · {record.remembered}/{record.seen}
                  </small>
                )}
              </article>
            );
          })}
        </div>
        <p className="english-due" data-testid="english-review-count">
          {due.length} repasos recomendados hoy · siguiente práctica espaciada: 1, 3, 7, 14 y 30 días
        </p>
      </section>
      <div className="boot-coop" data-testid="boot-coop-role">
        <strong>{peerConnected ? 'COMPAÑERO/A CONECTADO/A' : 'ESPERANDO AL COMPAÑERO/A'}</strong>
        <span>Los roles alternan por nivel. Cada jugador mantiene su código, evaluación y vocabulario separados.</span>
      </div>
    </section>
  );
}

function loadReview(playerId: string): ReviewMap {
  try {
    return JSON.parse(localStorage.getItem(`boot-english-review:${playerId}`) || '{}');
  } catch {
    return {};
  }
}
