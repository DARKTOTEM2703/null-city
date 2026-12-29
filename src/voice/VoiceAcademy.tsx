import { useMemo, useState } from 'react';
import { call } from '../api';
import { assessVoiceReply, type Scene } from './voiceRules';
import { SCENES as scenes } from './scenes';
import './voice-academy.css';

type Session = { playerId: string; token: string; name: string };
type Review = { stage: number; due: string; seen: number; remembered: number };
type Attempt = { scene: Scene; level: 'A1' | 'A2'; date: string; words: number; notes: string[] };
type Transcript = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
const dueDays = [1, 3, 7, 14, 30];
const storageKey = (id: string) => `nullvoice-progress-v1:${id}`;
const historyKey = (id: string) => `nullvoice-history-v1:${id}`;
function loadHistory(id: string): Attempt[] {
  try {
    return JSON.parse(localStorage.getItem(historyKey(id)) || '[]');
  } catch {
    return [];
  }
}
function loadReview(id: string): Record<string, Review> {
  try {
    return JSON.parse(localStorage.getItem(storageKey(id)) || '{}');
  } catch {
    return {};
  }
}
function nextDay(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function VoiceAcademy({
  session,
  onClose,
  initialScene = 'nova',
}: {
  session: Session;
  onClose: () => void;
  initialScene?: Scene;
}) {
  const [scene, setScene] = useState<Scene>(initialScene),
    [level, setLevel] = useState<'A1' | 'A2'>(() =>
      localStorage.getItem(`nullvoice-level-v1:${session.playerId}`) === 'A2' ? 'A2' : 'A1',
    ),
    [draft, setDraft] = useState(''),
    [showTranslation, setShowTranslation] = useState(true),
    [rate, setRate] = useState(0.9),
    [message, setMessage] = useState(''),
    [result, setResult] = useState<ReturnType<typeof assessVoiceReply> | null>(null),
    [allowBrowserVoice, setAllowBrowserVoice] = useState(false),
    [listening, setListening] = useState(false),
    [review, setReview] = useState(() => loadReview(session.playerId)),
    [history, setHistory] = useState(() => loadHistory(session.playerId)),
    [saved, setSaved] = useState(false);
  const base = scenes[scene],
    prompt = level === 'A1' ? { ...base, ...base.a1 } : base,
    speech = window as Transcript,
    Recognition = speech.SpeechRecognition || speech.webkitSpeechRecognition;
  const due = useMemo(
    () => Object.values(review).filter((item) => item.due <= new Date().toISOString().slice(0, 10)).length,
    [review],
  );
  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) {
      setMessage('Este navegador no ofrece lectura en voz alta. Puedes leer los subtítulos.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    window.speechSynthesis.speak(utterance);
  };
  const listen = () => {
    if (!Recognition) {
      setMessage('El reconocimiento de voz no está disponible en este navegador. Escribe tu respuesta abajo.');
      return;
    }
    if (!allowBrowserVoice) {
      setMessage('Lee y acepta primero el aviso de privacidad del micrófono.');
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((item) => item[0].transcript)
          .join(' ')
          .trim();
        setDraft((current) => (current ? `${current} ${transcript}` : transcript));
        setMessage('Transcripción editable. Revísala antes de enviar.');
      };
      recognition.onerror = (event) =>
        setMessage(
          event.error === 'not-allowed'
            ? 'El navegador no concedió acceso al micrófono. Puedes escribir la respuesta.'
            : 'No se pudo reconocer esta respuesta. Intenta otra vez o escríbela.',
        );
      recognition.onend = () => setListening(false);
      setListening(true);
      setMessage('Escuchando solo después de tu pulsación…');
      recognition.start();
    } catch {
      setListening(false);
      setMessage('No se pudo iniciar el micrófono. Usa la respuesta escrita.');
    }
  };
  const practice = () => {
    const evaluated = assessVoiceReply(draft, scene);
    setResult(evaluated);
    setSaved(false);
    const entry: Attempt = {
      scene,
      level,
      date: new Date().toISOString(),
      words: evaluated.words,
      notes: evaluated.notes,
    };
    const next = [entry, ...history].slice(0, 30);
    setHistory(next);
    localStorage.setItem(historyKey(session.playerId), JSON.stringify(next));
    setMessage('Guía determinista de idioma. No evalúa pronunciación ni certifica tu nivel.');
  };
  const remember = (term: string, known: boolean) => {
    const old = review[term] || { stage: 0, due: '', seen: 0, remembered: 0 };
    const stage = known ? Math.min(dueDays.length - 1, old.stage + 1) : 0;
    const next = {
      ...review,
      [term]: {
        stage,
        due: nextDay(dueDays[known ? Math.min(old.stage, dueDays.length - 1) : 0]),
        seen: old.seen + 1,
        remembered: old.remembered + (known ? 1 : 0),
      },
    };
    setReview(next);
    localStorage.setItem(storageKey(session.playerId), JSON.stringify(next));
  };
  const saveToNotebook = async () => {
    if (!result || !draft.trim()) return;
    setMessage('Guardando en tu bitácora personal…');
    try {
      const res = await call('/api/notebook', session.token, {
        method: 'POST',
        json: {
          category: 'english',
          title: `${prompt.title}: práctica`,
          tags: ['NULL//VOICE', level, scene],
          concept: prompt.title,
          district: 1,
          level: scene === 'nova' || scene === 'cafe' ? 1 : 6,
          language: 'english',
          body: `Escena: ${prompt.setting}\nPregunta: ${prompt.prompt}\nMi respuesta: ${draft}\n\nGuía: ${result.notes.length ? result.notes.join(' ') : 'Sin sugerencias gramaticales de esta revisión.'}\n\nNota: revisión determinista de práctica; no certifica nivel ni pronunciación.`,
          reviewOn: nextDay(1),
          visibility: 'private',
          room: '',
        },
      });
      if (!res.ok) throw new Error('No se pudo guardar en la bitácora.');
      setSaved(true);
      setMessage('Práctica guardada en tu bitácora privada; repaso sugerido para mañana.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar.');
    }
  };
  return (
    <div className="voice-shade" role="presentation">
      <section
        className="voice-panel"
        role="dialog"
        aria-modal="true"
        aria-label="NULL//VOICE · academia de inglés"
        data-testid="voice-academy"
      >
        <header className="voice-head">
          <div>
            <small>NULL//VOICE · INGLÉS COTIDIANO Y DE TRABAJO</small>
            <h2>Practica hablando, a tu ritmo</h2>
            <p>
              Tu inglés avanza por separado del código. Los ejercicios son guías de práctica, no exámenes certificados.
            </p>
          </div>
          <button
            data-testid="voice-close"
            onClick={() => {
              window.speechSynthesis?.cancel();
              onClose();
            }}
          >
            CERRAR ×
          </button>
        </header>
        <div className="voice-toolbar">
          <label>
            Nivel de práctica
            <select
              aria-label="Nivel de inglés"
              value={level}
              onChange={(event) => {
                const next = event.target.value as 'A1' | 'A2';
                setLevel(next);
                localStorage.setItem(`nullvoice-level-v1:${session.playerId}`, next);
              }}
            >
              <option>A1</option>
              <option>A2</option>
            </select>
          </label>
          <span>A1 · A2 disponible en esta primera entrega</span>
          <b>{due} repasos recomendados</b>
        </div>
        <nav className="voice-scenes" aria-label="Situaciones de conversación">
          {(Object.keys(scenes) as Scene[]).map((key) => (
            <button
              key={key}
              aria-pressed={scene === key}
              onClick={() => {
                setScene(key);
                setDraft('');
                setResult(null);
                setMessage('');
              }}
            >
              {scenes[key].title}
              <small>{scenes[key].tag}</small>
            </button>
          ))}
        </nav>
        <main className="voice-content">
          <section className="voice-dialogue">
            <small>{prompt.setting}</small>
            <div className="voice-npc">
              <span className="voice-orb" aria-hidden="true">
                N
              </span>
              <div>
                <b>Nova</b>
                <p lang="en">{prompt.prompt}</p>
                {showTranslation && <p className="voice-translation">{prompt.translation}</p>}
                <button onClick={() => speak(prompt.prompt)}>↻ ESCUCHAR OTRA VEZ</button>
              </div>
            </div>
            <div className="voice-controls">
              <button onClick={() => setShowTranslation((value) => !value)}>
                {showTranslation ? 'OCULTAR TRADUCCIÓN' : 'VER TRADUCCIÓN'}
              </button>
              <label>
                Velocidad{' '}
                <input
                  aria-label="Velocidad de voz"
                  type="range"
                  min="0.65"
                  max="1.15"
                  step="0.05"
                  value={rate}
                  onChange={(event) => setRate(Number(event.target.value))}
                />
                <output>{rate.toFixed(2)}×</output>
              </label>
            </div>
            <div className="voice-model">
              <small>Ejemplo para inspirarte (opcional)</small>
              <p lang="en">{prompt.model}</p>
              {showTranslation && <span>{prompt.translationModel}</span>}
              <button onClick={() => speak(prompt.model)}>ESCUCHAR EJEMPLO</button>
            </div>
          </section>
          <section className="voice-response">
            <label htmlFor="voice-answer">Tu respuesta · puedes escribir o editar la transcripción</label>
            <textarea
              id="voice-answer"
              data-testid="voice-answer"
              maxLength={1000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write your answer here… / Escribe tu respuesta aquí…"
            />
            <div className="voice-actions">
              {Recognition ? (
                <button type="button" data-testid="voice-mic" disabled={listening} onClick={listen}>
                  {listening ? 'ESCUCHANDO…' : '🎙 PULSAR PARA HABLAR'}
                </button>
              ) : (
                <span className="voice-no-mic">Reconocimiento de voz no disponible; usa el cuadro de texto.</span>
              )}
              <button type="button" data-testid="voice-check" disabled={!draft.trim()} onClick={practice}>
                REVISAR MI MENSAJE
              </button>
            </div>
            {Recognition && (
              <label className="voice-consent">
                <input
                  type="checkbox"
                  checked={allowBrowserVoice}
                  onChange={(event) => setAllowBrowserVoice(event.target.checked)}
                />
                <span>
                  Entiendo que la función de voz la procesa mi navegador y su proveedor; ese servicio podría enviar
                  audio fuera de NULL//CITY. La aplicación no graba ni guarda audio. Solo iniciaré el micrófono al
                  pulsar el botón.
                </span>
              </label>
            )}
            {result && (
              <section className="voice-feedback" aria-live="polite" data-testid="voice-feedback">
                <b>Guía de práctica · {level}</b>
                <p>
                  {result.clear} · {result.words} palabras escritas/transcritas.
                </p>
                <ul>
                  {result.signals.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                {result.notes.length ? (
                  <div>
                    <strong>Una idea para revisar</strong>
                    {result.notes.map((item) => (
                      <p key={item}>{item}</p>
                    ))}
                  </div>
                ) : (
                  <p>
                    ¡Tu respuesta tiene una estructura útil para esta conversación! Prueba ahora una variante con tus
                    propias palabras.
                  </p>
                )}
                <small>No se evalúa acento, pronunciación ni fluidez real. Esta guía no certifica nivel.</small>
                <button data-testid="voice-save-note" disabled={saved} onClick={() => void saveToNotebook()}>
                  {saved ? 'GUARDADO EN BITÁCORA' : 'GUARDAR TRANSCRIPCIÓN Y REPASO'}
                </button>
              </section>
            )}
            {message && (
              <p className="voice-message" role="status">
                {message}
              </p>
            )}
          </section>
          <aside className="voice-vocabulary">
            <small>VOCABULARIO DE ESTA ESCENA · TARJETAS DE REPASO</small>
            {prompt.terms.map(([term, translation]) => {
              const record = review[`${scene}:${term}`];
              return (
                <article key={term}>
                  <b>{term}</b>
                  <span>{translation}</span>
                  {record && (
                    <small>
                      Repaso: {record.due} · {record.remembered}/{record.seen}
                    </small>
                  )}
                  <div>
                    <button onClick={() => remember(`${scene}:${term}`, true)}>LO RECUERDO</button>
                    <button onClick={() => remember(`${scene}:${term}`, false)}>REPASAR</button>
                  </div>
                </article>
              );
            })}
            <p>Intervalos tranquilos: 1, 3, 7, 14 y 30 días. Sin rachas ni penalización por descansar.</p>
            <div className="voice-history">
              <small>PRÁCTICAS RECIENTES · PRIVADAS EN ESTE NAVEGADOR</small>
              {history.slice(0, 4).map((item, index) => (
                <article key={`${item.date}-${index}`}>
                  <b>
                    {scenes[item.scene].title} · {item.level}
                  </b>
                  <span>
                    {item.words} palabras · {item.notes.length ? `${item.notes.length} sugerencias` : 'sin sugerencias'}
                  </span>
                </article>
              ))}
              {!history.length && <span>Aquí aparecerán tus intentos.</span>}
            </div>
          </aside>
        </main>
        <footer>
          Los subtítulos y la alternativa escrita siempre están disponibles. No usamos IA generativa, no guardamos audio
          y no calificamos pronunciación.
        </footer>
      </section>
    </div>
  );
}
