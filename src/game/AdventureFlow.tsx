import { useEffect, useMemo, useRef, useState } from 'react';
import { call } from '../api';
import novaPortrait from '../assets/nova-technician.webp';
import { isCorrectGeneratorConfiguration, robotReachesRelay, traceRobotProgram } from './coopRules';
import './adventure-flow.css';

export type WorldAction = { action: string; playerId: string; sequence: number; data?: string } | null;
type StoryStep = 'wake' | 'nova' | 'mystery' | 'generator' | 'puzzle' | 'lesson' | 'practice' | 'reward' | 'social';
type RoleSlot = 'owner' | 'guest';
const storySteps: StoryStep[] = [
  'wake',
  'nova',
  'mystery',
  'generator',
  'puzzle',
  'lesson',
  'practice',
  'reward',
  'social',
];
const isStoryStep = (value: unknown): value is StoryStep =>
  typeof value === 'string' && storySteps.includes(value as StoryStep);

export function AdventureFlow({
  playerId,
  sessionToken,
  roleSlot,
  peerConnected,
  event,
  onSend,
  onTravel,
  onOpenLesson,
  onRelayGate,
  open = true,
}: {
  playerId: string;
  sessionToken: string;
  roleSlot: RoleSlot;
  peerConnected: boolean;
  event: WorldAction;
  onSend: (action: string, data?: string) => void;
  onTravel: (place: 'city' | 'home' | 'cafe' | 'roof') => void;
  onOpenLesson: () => void;
  onRelayGate: (ready: boolean) => void;
  open?: boolean;
}) {
  const [step, setStep] = useState<StoryStep>('wake');
  const [checkpointReady, setCheckpointReady] = useState(false);
  const [checkpointStatus, setCheckpointStatus] = useState<'saving' | 'saved' | 'local'>('saving');
  const [dialogue, setDialogue] = useState(false);
  const [branch, setBranch] = useState('');
  const [plan, setPlan] = useState('');
  const [partnerPlan, setPartnerPlan] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [generatorBits, setGeneratorBits] = useState('000');
  const [partnerGenerator, setPartnerGenerator] = useState('');
  const [generatorReviewed, setGeneratorReviewed] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const [message, setMessage] = useState('');
  const lastEvent = useRef<WorldAction>(null);
  const checkpointKey = `nullcity-story-checkpoint-v1:${playerId}`;
  const role = useMemo(() => {
    const navigator = roleSlot === 'owner' ? !swapped : swapped;
    return navigator ? 'navigator' : 'pilot';
  }, [roleSlot, swapped]);
  useEffect(() => {
    let active = true;
    void call('/api/story/checkpoint', sessionToken)
      .then(async (response) => {
        if (!response.ok) throw new Error('checkpoint unavailable');
        const value = (await response.json()) as { checkpoint?: unknown };
        if (!isStoryStep(value.checkpoint)) throw new Error('checkpoint invalid');
        if (active) {
          setStep(value.checkpoint);
          localStorage.setItem(checkpointKey, value.checkpoint);
          setCheckpointStatus('saved');
        }
      })
      .catch(() => {
        const local = localStorage.getItem(checkpointKey);
        if (active) {
          if (isStoryStep(local)) setStep(local);
          setCheckpointStatus('local');
        }
      })
      .finally(() => {
        if (active) setCheckpointReady(true);
      });
    return () => {
      active = false;
    };
  }, [checkpointKey, sessionToken]);
  // A restored street mission should reopen the street scene, not strand its narrative panel at home.
  useEffect(() => {
    if (checkpointReady && step !== 'wake' && step !== 'social') onTravel('city');
  }, [checkpointReady, step, onTravel]);
  useEffect(() => {
    if (!checkpointReady) return;
    localStorage.setItem(checkpointKey, step);
    setCheckpointStatus('saving');
    const controller = new AbortController();
    void call('/api/story/checkpoint', sessionToken, {
      method: 'PUT',
      json: { checkpoint: step },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('checkpoint save failed');
        setCheckpointStatus('saved');
      })
      .catch(() => {
        if (!controller.signal.aborted) setCheckpointStatus('local');
      });
    return () => controller.abort();
  }, [checkpointKey, checkpointReady, sessionToken, step]);
  useEffect(() => {
    onRelayGate(step === 'reward');
  }, [step, onRelayGate]);
  useEffect(() => {
    if (!event || event === lastEvent.current) return;
    lastEvent.current = event;
    if (event.action === 'talk-to-nova' && step === 'nova') {
      setDialogue(true);
      return;
    }
    if (event.action === 'nova-story-dialogue' && step === 'nova') {
      setDialogue(true);
      return;
    }
    if (event.action === 'inspect-terminal') {
      setStep('generator');
      setDialogue(false);
      return;
    }
    if (event.action === 'generator-plan' && event.playerId !== playerId) {
      setPartnerGenerator(event.data || '');
      setGeneratorReviewed(false);
      setMessage('Llegó el diagnóstico del circuito. Comprueben juntos las tres líneas antes de energizarlo.');
      return;
    }
    if (event.action === 'generator-review' && event.playerId !== playerId) {
      if (event.data === generatorBits && isCorrectGeneratorConfiguration(generatorBits)) {
        setGeneratorReviewed(true);
        setMessage('Tu pareja confirmó el circuito. Ya pueden devolver energía al repetidor.');
      }
      return;
    }
    if (event.action === 'generator-run') {
      setStep('puzzle');
      setMessage('El generador volvió a encenderse. El robot de mensajería ya puede salir.');
      return;
    }
    if (event.action === 'robot-plan' && event.playerId !== playerId) {
      setPartnerPlan(event.data || '');
      setReviewed(false);
      setMessage('Nova abrió una línea directa con quien está programando. Revisen esta ruta juntos.');
      return;
    }
    if (event.action === 'robot-review' && event.playerId !== playerId) {
      if (event.data === plan) {
        setReviewed(true);
        setMessage('Tu pareja revisó la ruta. El simulador está listo para probarla.');
      }
      return;
    }
    if (event.action === 'robot-swap') {
      setSwapped((v) => !v);
      setPlan('');
      setPartnerPlan('');
      setReviewed(false);
      setGeneratorBits('000');
      setPartnerGenerator('');
      setGeneratorReviewed(false);
      setMessage('Intercambiaron puestos. Ahora la otra persona recibe la información reservada.');
      return;
    }
    if (event.action === 'robot-run') {
      setStep('lesson');
      setMessage('El robot alcanzó el destino. La consola dejó al descubierto una pista del apagón.');
      return;
    }
    if (event.action === 'cooperative-reward') {
      setStep('social');
      setMessage(
        'La señal volvió a casa: ganaron 20 monedas cada quien. Es una recompensa del juego, no una aprobación académica.',
      );
    }
  }, [event, playerId, step, plan]);

  const add = (command: 'F' | 'R' | 'L') => {
    if (plan.length < 8) {
      setPlan((v) => v + command);
      setReviewed(false);
    }
  };
  const route = partnerPlan ? traceRobotProgram(partnerPlan) : null;
  const routeIsValid = robotReachesRelay(partnerPlan);
  const title = (
    {
      wake: 'Una noche sin electricidad',
      nova: 'La frecuencia de Nova',
      mystery: 'El registro imposible',
      generator: 'Tres líneas de energía',
      puzzle: 'Protocolo: vuelve a casa',
      lesson: 'La primera línea',
      practice: 'Turno individual',
      reward: 'El relé despierta',
      social: 'Un respiro bajo la lluvia',
    } as const
  )[step];
  if (!checkpointReady) return null;
  return (
    <aside
      className={`adventure-flow ${open ? '' : 'adventure-flow-hidden'}`}
      aria-label="Misión del prólogo"
      data-testid="adventure-flow"
      data-step={step}
      aria-hidden={!open}
    >
      <div className="adventure-flow-head">
        <span>HISTORIA · DISTRITO 01</span>
        <small>
          {step.toUpperCase()} ·{' '}
          {checkpointStatus === 'saved' ? 'GUARDADO' : checkpointStatus === 'saving' ? 'GUARDANDO' : 'LOCAL'}
        </small>
      </div>
      <h2>{title}</h2>
      {!peerConnected && (step === 'generator' || step === 'puzzle') && (
        <p className="adventure-hint" role="status">
          Esta reparación es para dos: los controles se activan cuando tu pareja esté conectada.
        </p>
      )}
      {step === 'wake' && (
        <>
          <p>
            Despiertan con el apartamento a oscuras. El reloj detenido marca <b>02:17</b>; su mascota robot empuja una
            taza vacía por el suelo.
          </p>
          <p className="adventure-soft">En la radio de emergencia se oye una voz conocida: “¿Siguen ahí?”</p>
          <button
            data-testid="adventure-wake"
            onClick={() => {
              setStep('nova');
              onTravel('city');
            }}
          >
            LEVANTARSE Y SALIR A LA LLUVIA →
          </button>
        </>
      )}
      {step === 'nova' && (
        <>
          <p>
            Caminen hasta la figura de mantenimiento y pulsen <kbd>E</kbd>. Nova está llamando desde la calle
            residencial.
          </p>
          <div className="adventure-hint">WASD / flechas · E para interactuar</div>
          {dialogue && (
            <section className="adventure-dialogue" data-testid="nova-branch-dialogue">
              <img src={novaPortrait} alt="Nova, técnica de guardia" />
              <div>
                <small>NOVA · RADIO DE EMERGENCIA</small>
                {!branch ? (
                  <>
                    <p>
                      “La red principal cayó once segundos después que este edificio. Eso no fue una falla en cadena.”
                    </p>
                    <button onClick={() => setBranch('first')}>¿Qué pasó primero?</button>
                    <button onClick={() => setBranch('key')}>¿Quién usó la llave?</button>
                  </>
                ) : (
                  <>
                    <p>
                      {branch === 'first'
                        ? '“La señal residencial se cortó primero. Alguien conocía el orden exacto de los relés.”'
                        : '“La llave de mantenimiento salió desde una consola dentro del distrito. El registro tiene una firma borrada.”'}
                    </p>
                    <button
                      onClick={() => {
                        setBranch('');
                        setDialogue(false);
                        setStep('mystery');
                      }}
                    >
                      BUSCAR EL REGISTRO →
                    </button>
                  </>
                )}
              </div>
            </section>
          )}
        </>
      )}
      {step === 'mystery' && (
        <>
          <p>
            Una terminal vieja conserva una línea del registro. Examínenla entre los dos; la consola revela un plano de
            control de un pequeño robot de servicio.
          </p>
          <div className="mystery-clue">
            “La llave se usó desde una consola interna.”<small>Registro · 02:17:11</small>
          </div>
          <p className="adventure-soft">
            La voz de Nova vuelve por radio: “El robot de mensajería aún tiene batería. Si llega al repetidor, podrá
            leer la firma.”
          </p>
          <div className="adventure-hint">Acérquense al kiosco de la izquierda y pulsen E.</div>
        </>
      )}
      {step === 'generator' && (
        <section className="robot-puzzle generator-puzzle" data-testid="generator-puzzle">
          <div className="puzzle-role">
            TU PUESTO · {role === 'navigator' ? 'DIAGNÓSTICO / REVISIÓN' : 'OPERACIÓN / CIRCUITO'}
          </div>
          {role === 'navigator' ? (
            <>
              <p>
                El plano de mantenimiento está solo en tu consola. Dile a tu pareja qué interruptores deben estar
                activos; no le dictes una respuesta para copiar, cuéntale por qué.
              </p>
              <div className="mystery-clue" data-testid="generator-clue">
                <b>NOTA DE NOVA · CIRCUITO DE 3 LÍNEAS</b>
                <br />
                Activa la línea roja. La azul debe quedar aislada. El puente ámbar debe conducir energía.
                <small>Comparte el orden izquierda → derecha.</small>
              </div>
              {partnerGenerator && (
                <div className="partner-program" data-testid="generator-partner-plan">
                  <small>
                    LECTURA RECIBIDA ·{' '}
                    {partnerGenerator
                      .split('')
                      .map((b, i) => `L${i + 1}:${b === '1' ? 'ON' : 'OFF'}`)
                      .join(' · ')}
                  </small>
                  <p>
                    {partnerGenerator === '101'
                      ? 'La lectura coincide con el diagnóstico. Explícale a quien opera por qué cada línea está así.'
                      : 'Todavía no coincide. Revisa cada línea con tu pareja; pueden reintentarlo.'}
                  </p>
                  <button
                    data-testid="generator-review"
                    disabled={partnerGenerator !== '101' || !peerConnected}
                    onClick={() => {
                      onSend('generator-review', partnerGenerator);
                      setMessage('Confirmaste la lectura del circuito.');
                    }}
                  >
                    CONFIRMAR CIRCUITO
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <p>
                No puedes ver el diagnóstico de Nova. Pregunta a tu pareja qué hace cada interruptor y prueba el
                circuito; hay reintentos ilimitados.
              </p>
              <div className="generator-switches" aria-label="Interruptores del generador">
                {Array.from(generatorBits).map((bit, i) => (
                  <button
                    key={i}
                    type="button"
                    data-testid={`generator-switch-${i}`}
                    aria-pressed={bit === '1'}
                    disabled={!peerConnected}
                    onClick={() => {
                      setGeneratorBits((v) =>
                        v
                          .split('')
                          .map((b, j) => (j === i ? (b === '1' ? '0' : '1') : b))
                          .join(''),
                      );
                      setGeneratorReviewed(false);
                    }}
                  >
                    <small>LÍNEA {i + 1}</small>
                    <b>{bit === '1' ? 'ENCENDIDA' : 'AISLADA'}</b>
                  </button>
                ))}
              </div>
              <div className="sequence-tape" data-testid="generator-state">
                {Array.from(generatorBits).map((b, i) => (
                  <code key={i}>{b}</code>
                ))}
              </div>
              <div className="puzzle-actions">
                <button
                  data-testid="generator-plan-send"
                  disabled={!peerConnected}
                  onClick={() => {
                    onSend('generator-plan', generatorBits);
                    setMessage('La lectura llegó a Nova y a tu pareja para revisión.');
                  }}
                >
                  ENVIAR LECTURA →
                </button>
                <button
                  disabled={generatorBits === '000'}
                  onClick={() => {
                    setGeneratorBits('000');
                    setGeneratorReviewed(false);
                  }}
                >
                  REINICIAR INTERRUPTORES
                </button>
              </div>
              {generatorReviewed && (
                <div className="puzzle-approved" role="status">
                  Tu pareja revisó el circuito. Esto cambia el mundo del juego; no aprueba Java.
                </div>
              )}
              <button
                data-testid="generator-run"
                className="robot-run"
                disabled={!generatorReviewed || !peerConnected}
                onClick={() => onSend('generator-run')}
              >
                ⚡ ENERGIZAR GENERADOR
              </button>
            </>
          )}
          {roleSlot === 'owner' && (
            <button className="swap-roles" disabled={!peerConnected} onClick={() => onSend('robot-swap')}>
              INTERCAMBIAR ROLES
            </button>
          )}
          <p className="puzzle-safety">
            Rompecabezas visual sin compilación Java, nota, dominio ni monedas. Pueden equivocarse y volver a probar.
          </p>
        </section>
      )}
      {step === 'puzzle' && (
        <section className="robot-puzzle" data-testid="robot-puzzle">
          <div className="puzzle-role">
            TU PUESTO · {role === 'navigator' ? 'NAVEGACIÓN / REVISIÓN' : 'OPERACIÓN / SECUENCIA'}
          </div>
          {!peerConnected && (
            <p className="adventure-soft">
              Este reto requiere a tu pareja en la sala. Cuando se conecte, cada una tendrá información distinta.
            </p>
          )}
          {role === 'navigator' ? (
            <>
              <p>
                El mapa solo aparece en esta consola. Transmítele la ruta a quien opera el robot y revisa el programa
                que te mande.
              </p>
              <div className="robot-map" aria-label="Mapa de la ruta del robot">
                {Array.from({ length: 12 }, (_, i) => {
                  const x = i % 4,
                    y = Math.floor(i / 4),
                    start = x === 0 && y === 2,
                    target = x === 2 && y === 1,
                    visited = route?.path.some((p) => p.x === x && p.y === y) ?? false;
                  return (
                    <div
                      key={i}
                      className={`${start ? 'start ' : ''}${target ? 'target ' : ''}${visited ? 'visited' : ''}`}
                      data-testid={`robot-cell-${x}-${y}`}
                    >
                      {start && partnerPlan ? '🤖' : start ? 'IN' : target ? '◎' : visited ? '·' : ''}
                    </div>
                  );
                })}
              </div>
              <div className="mystery-clue">
                <b>MAPA RESERVADO PARA NAVEGACIÓN</b>
                <br />
                El robot inicia mirando al norte en (0,2). El repetidor está al este, dos casillas, y al norte, una.{' '}
                <small>F = avanzar · R = girar a la derecha · L = girar a la izquierda</small>
              </div>
              {partnerPlan && (
                <div className="partner-program" data-testid="partner-program">
                  <small>SECUENCIA RECIBIDA · {partnerPlan}</small>
                  <p>
                    {routeIsValid
                      ? 'La ruta termina en el repetidor. Puedes aprobarla.'
                      : 'La ruta no llega todavía. Pídele que revise el orden; no le muestres la respuesta.'}
                  </p>
                  <button
                    data-testid="robot-review"
                    disabled={!routeIsValid || !peerConnected}
                    onClick={() => {
                      onSend('robot-review', partnerPlan);
                      setMessage('Le avisaste a tu pareja que la ruta está lista para el simulador.');
                    }}
                  >
                    REVISÉ LA RUTA
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <p>
                Tu pantalla no muestra el destino. La persona que navega tiene el mapa; pídele las instrucciones con sus
                propias palabras.
              </p>
              <div className="command-bank">
                <button
                  data-testid="robot-command-F"
                  disabled={!peerConnected || plan.length >= 8}
                  onClick={() => add('F')}
                >
                  F · AVANZAR
                </button>
                <button
                  data-testid="robot-command-R"
                  disabled={!peerConnected || plan.length >= 8}
                  onClick={() => add('R')}
                >
                  R · GIRAR DERECHA
                </button>
                <button
                  data-testid="robot-command-L"
                  disabled={!peerConnected || plan.length >= 8}
                  onClick={() => add('L')}
                >
                  L · GIRAR IZQUIERDA
                </button>
              </div>
              <div className="sequence-tape" data-testid="robot-sequence">
                {plan ? (
                  Array.from(plan).map((c, i) => <code key={`${c}${i}`}>{c}</code>)
                ) : (
                  <span>Aún no hay instrucciones</span>
                )}
              </div>
              <div className="puzzle-actions">
                <button
                  disabled={!plan || !peerConnected}
                  onClick={() => {
                    onSend('robot-plan', plan);
                    setMessage('La secuencia llegó al mapa de navegación. Escucha la revisión de tu pareja.');
                  }}
                >
                  ENVIAR PARA REVISIÓN →
                </button>
                <button
                  disabled={!plan}
                  onClick={() => {
                    setPlan((v) => v.slice(0, -1));
                    setReviewed(false);
                  }}
                >
                  DESHACER
                </button>
                <button
                  disabled={!plan}
                  onClick={() => {
                    setPlan('');
                    setReviewed(false);
                  }}
                >
                  BORRAR
                </button>
              </div>
              {reviewed && (
                <div className="puzzle-approved" role="status">
                  Tu pareja revisó el recorrido. Ejecutar solo reproduce este minijuego; no aprueba Java.
                </div>
              )}
              <button
                data-testid="robot-run"
                className="robot-run"
                disabled={!reviewed || !peerConnected}
                onClick={() => onSend('robot-run')}
              >
                ▶ PROBAR ROBOT
              </button>
            </>
          )}
          <p className="puzzle-safety">
            Este rompecabezas de secuencias no compila Java, no registra habilidades y no da monedas.
          </p>
          {roleSlot === 'owner' && (
            <button className="swap-roles" disabled={!peerConnected} onClick={() => onSend('robot-swap')}>
              INTERCAMBIAR ROLES
            </button>
          )}
        </section>
      )}
      {step === 'lesson' && (
        <>
          <p>
            El robot encontró un dato en la memoria: una consola se abrió a las 02:17. La siguiente pieza del misterio
            requiere entender cómo empieza un programa Java.
          </p>
          <div className="lesson-callout">
            Solo verán una introducción y podrán escribir por separado. El compilador sigue desactivado; nada de esto
            marca el nivel como aprobado.
          </div>
          <button data-testid="open-java-lesson" onClick={onOpenLesson}>
            IR A LA COMPUTADORA · JAVA 01 →
          </button>
          <button className="flow-secondary" onClick={() => setStep('practice')}>
            VER EL RETO INDIVIDUAL
          </button>
        </>
      )}
      {step === 'practice' && (
        <>
          <p>
            <b>Tu turno a solas:</b> escribe desde cero un programa que muestre “Relé listo”. Tu borrador vive en tu
            perfil de navegador. Luego cambia de silla con tu pareja.
          </p>
          <div className="mystery-clue">
            <code>public class Main</code>
            <br />
            <code>public static void main(String[] args)</code>
            <br />
            <small>Escribe la estructura completa sin abrir la teoría si quieres practicar recuperación activa.</small>
          </div>
          <button data-testid="open-java-practice" onClick={onOpenLesson}>
            ESCRIBIR MI VERSIÓN →
          </button>
          <button
            data-testid="practice-turn-done"
            onClick={() => {
              setStep('reward');
              onSend('activate-relay');
            }}
          >
            TERMINÉ MI TURNO · APORTAR AL RELÉ
          </button>
          <p className="puzzle-safety">
            Es una auto-declaración para continuar la historia; no acredita conocimiento ni produce una nota.
          </p>
        </>
      )}
      {step === 'reward' && (
        <>
          <p>Tu señal ya salió. Ahora esperan la contribución de la otra consola; no hace falta volver a pulsar.</p>
          <div className="adventure-hint">
            El rompecabezas no otorga monedas. La recompensa del relé es independiente de la práctica de Java.
          </div>
          <span className="puzzle-approved" role="status">
            Contribución enviada · sincronizando con tu pareja
          </span>
        </>
      )}
      {step === 'social' && (
        <>
          <p>
            El distrito volvió a tener luz. Ganaron 20 monedas cada quien para decorar su hogar; el logro es social, no
            una aprobación académica.
          </p>
          <p className="adventure-soft">
            La historia puede descansar aquí. No hay racha, cronómetro ni penalización por irse.
          </p>
          <div className="social-destinations">
            <button onClick={() => onTravel('home')}>VOLVER AL APARTAMENTO</button>
            <button onClick={() => onTravel('cafe')}>IR AL CAFÉ LÚMEN</button>
            <button onClick={() => onTravel('roof')}>SUBIR A LA AZOTEA</button>
          </div>
        </>
      )}
      {message && (
        <p className="adventure-status" role="status">
          {message}
        </p>
      )}
      <footer className="adventure-flow-footer">
        <span>Progreso narrativo personal · sin nota académica</span>
        <button
          onClick={() => {
            setStep('wake');
            setDialogue(false);
            setBranch('');
            setPlan('');
            setPartnerPlan('');
            setReviewed(false);
            onTravel('home');
          }}
        >
          REINICIAR PRÓLOGO
        </button>
      </footer>
    </aside>
  );
}
